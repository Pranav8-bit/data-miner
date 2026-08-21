const SUPABASE_URL = "https://rtikmatpgmibbpfkobgg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_J7pb_npc37L_ubnTOTdNgQ__DCv6oOj";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let records = [];

// ========================================
// LOAD DATA
// ========================================

async function loadRecords() {
    const { data, error } = await supabaseClient
        .from("mining_records")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        console.error(error);
        alert("Database error: " + error.message);
        return;
    }

    records = data || [];

    renderRecords();
    updateStats();
    
    // Call the new automated CRM analytics
    await loadCategoryAnalytics(); 
}

// ========================================
// RENDER TABLE
// ========================================

function renderRecords(data = records) {
    const table = document.getElementById("recordsTable");
    table.innerHTML = "";

    if (data.length === 0) {
        table.innerHTML = `
            <tr>
                <td colspan="7" style="text-align:center;padding:40px;color:var(--text-muted);">
                    No mining records found.
                </td>
            </tr>
        `;
        document.getElementById("recordCount").textContent = "0 records";
        return;
    }

    data.forEach(record => {
        const row = document.createElement("tr");

        // We can still display the legacy manual count here if you want
        const interested = Number(record.interested_count) || 0;

        row.innerHTML = `
            <td>${escapeHTML(record.category)}</td>
            <td>📍 ${escapeHTML(record.location)}</td>
            <td>${escapeHTML(record.search_query || "-")}</td>
            <td>${formatDate(record.date_mined)}</td>
            <td>${record.lead_count || 0}</td>
            <td class="interested-cell">${interested}</td>
            <td>
                <span class="status ${record.status === "Mined" ? "mined" : "pending"}">
                    ${record.status === "Mined" ? "✓ Mined" : "⏳ Pending"}
                </span>
            </td>
            <td>
                <button class="action-btn" onclick="editRecord(${record.id})">✏️</button>
                <button class="action-btn" onclick="deleteRecord(${record.id})">🗑️</button>
            </td>
        `;

        table.appendChild(row);
    });

    document.getElementById("recordCount").textContent =
        `${data.length} record${data.length !== 1 ? "s" : ""}`;
}

// ========================================
// STATS
// ========================================

function updateStats() {
    const total = records.length;
    const mined = records.filter(r => r.status === "Mined").length;
    const pending = records.filter(r => r.status === "Pending").length;
    const leads = records.reduce((sum, r) => sum + (Number(r.lead_count) || 0), 0);

    document.getElementById("totalAreas").textContent = total;
    document.getElementById("minedAreas").textContent = mined;
    document.getElementById("pendingAreas").textContent = pending;
    document.getElementById("totalLeads").textContent = leads.toLocaleString();
}

// ========================================
// DYNAMIC CATEGORY ANALYSIS (FIXED)
// Now reads from your manual inputs in mining_records
// ========================================

async function loadCategoryAnalytics() {
    try {
        // If there are no records loaded on the dashboard, show empty state
        if (!records || records.length === 0) {
            renderAnalyticsUI([]);
            return;
        }

        const categoryData = {};

        // Tally up total leads and interested leads from your manual inputs
        records.forEach(record => {
            const cat = (record.category || "Uncategorized").trim();
            const total = Number(record.lead_count) || 0;
            const interested = Number(record.interested_count) || 0;

            // Only process categories that have at least some leads
            if (total > 0 || interested > 0) {
                if (!categoryData[cat]) {
                    categoryData[cat] = { totalLeads: 0, interestedLeads: 0 };
                }

                categoryData[cat].totalLeads += total;
                categoryData[cat].interestedLeads += interested;
            }
        });

        const analysisArray = Object.keys(categoryData).map(category => {
            const stats = categoryData[category];
            const conversionRate = stats.totalLeads > 0
                ? ((stats.interestedLeads / stats.totalLeads) * 100).toFixed(1)
                : 0;

            return {
                category,
                totalLeads: stats.totalLeads,
                interestedLeads: stats.interestedLeads,
                conversionRate: parseFloat(conversionRate)
            };
        });

        // Sort by highest conversion rate first
        analysisArray.sort((a, b) =>
            b.conversionRate - a.conversionRate || b.interestedLeads - a.interestedLeads
        );

        // Render the progress bars
        renderAnalyticsUI(analysisArray);

    } catch (err) {
        console.error("Error generating analytics:", err);
    }
}

function renderAnalyticsUI(analysisArray) {
    const container = document.getElementById("categoryAnalytics");
    
    // Safety check just in case the container isn't in your HTML yet
    if (!container) return; 
    
    container.innerHTML = "";

    if (analysisArray.length === 0) {
        container.innerHTML = `
            <p style="color: var(--text-muted); font-size: 13px; text-align: center; padding: 20px;">
                No lead data found yet. Start adding leads to your new table to see performance.
            </p>
        `;
        return;
    }

    analysisArray.forEach((data, index) => {
        const row = document.createElement("div");
        row.className = "category-stat-row" + (index === 0 && data.interestedLeads > 0 ? " top-rank" : "");

        row.innerHTML = `
            <div class="cat-info">
                <div class="cat-name">${escapeHTML(data.category)}</div>
                <div class="cat-numbers">${data.interestedLeads} interested / ${data.totalLeads} total</div>
            </div>
            <div class="progress-bar-bg">
                <div class="progress-bar-fill" style="width: ${data.conversionRate}%"></div>
            </div>
            <div class="cat-percentage">${data.conversionRate}%</div>
        `;

        container.appendChild(row);
    });
}

// ========================================
// OPEN MODAL
// ========================================

function openModal(record = null) {
    document.getElementById("modal").classList.add("show");
    document.getElementById("duplicateWarning").classList.remove("show");

    const title = document.getElementById("modalTitle");

    if (record) {
        title.textContent = "Edit Mining Record";

        document.getElementById("recordId").value = record.id;
        document.getElementById("category").value = record.category;
        document.getElementById("location").value = record.location;
        document.getElementById("searchQuery").value = record.search_query || "";
        document.getElementById("dateMined").value = record.date_mined || "";
        document.getElementById("leadCount").value = record.lead_count || 0;
        document.getElementById("interestedCount").value = record.interested_count || 0;
        document.getElementById("status").value = record.status || "Mined";
        document.getElementById("notes").value = record.notes || "";
    } else {
        title.textContent = "Add Mining Record";
        document.getElementById("recordForm").reset();
        document.getElementById("recordId").value = "";
        document.getElementById("dateMined").value = new Date().toISOString().split("T")[0];
    }
}

// ========================================
// CLOSE MODAL
// ========================================

function closeModal() {
    document.getElementById("modal").classList.remove("show");
}

// ========================================
// SAVE RECORD
// ========================================

document.getElementById("recordForm").addEventListener("submit", async function (event) {
    event.preventDefault();

    const id = document.getElementById("recordId").value;
    const category = document.getElementById("category").value.trim();
    const location = document.getElementById("location").value.trim();
    const searchQuery = document.getElementById("searchQuery").value.trim();
    const dateMined = document.getElementById("dateMined").value;
    const leadCount = Number(document.getElementById("leadCount").value) || 0;
    const interestedCount = Number(document.getElementById("interestedCount").value) || 0;
    const status = document.getElementById("status").value;
    const notes = document.getElementById("notes").value.trim();

    // ----------------------------
    // DUPLICATE CHECK
    // ----------------------------

    const duplicate = records.find(record =>
        record.category.toLowerCase() === category.toLowerCase() &&
        record.location.toLowerCase() === location.toLowerCase() &&
        String(record.id) !== String(id)
    );

    if (duplicate) {
        const proceed = confirm(
            `⚠️ ${category} in ${location} has already been mined.\n\n` +
            `Last mined: ${formatDate(duplicate.date_mined)}\n` +
            `Leads: ${duplicate.lead_count || 0}\n\n` +
            `Do you want to save another record anyway?`
        );

        if (!proceed) return;
    }

    const recordData = {
        category,
        location,
        search_query: searchQuery,
        date_mined: dateMined || null,
        lead_count: leadCount,
        interested_count: interestedCount, // <--- PUT THIS BACK
        status,
        notes,
        updated_at: new Date().toISOString()
    };

    let result;

    if (id) {
        result = await supabaseClient.from("mining_records").update(recordData).eq("id", id);
    } else {
        result = await supabaseClient.from("mining_records").insert(recordData);
    }

    if (result.error) {
        console.error(result.error);
        alert(result.error.message);
        return;
    }

    closeModal();
    await loadRecords();
});

// ========================================
// EDIT
// ========================================

function editRecord(id) {
    const record = records.find(r => r.id === id);
    if (!record) return;
    openModal(record);
}

// ========================================
// DELETE
// ========================================

async function deleteRecord(id) {
    const confirmDelete = confirm("Are you sure you want to delete this record?");
    if (!confirmDelete) return;

    const { error } = await supabaseClient.from("mining_records").delete().eq("id", id);

    if (error) {
        alert(error.message);
        return;
    }

    await loadRecords();
}

// ========================================
// SEARCH / FILTER
// ========================================

function filterRecords() {
    const search = document.getElementById("searchInput").value.toLowerCase().trim();
    const status = document.getElementById("statusFilter").value;

    const filtered = records.filter(record => {
        const matchesSearch =
            record.category.toLowerCase().includes(search) ||
            record.location.toLowerCase().includes(search) ||
            (record.search_query || "").toLowerCase().includes(search);

        const matchesStatus = status === "all" || record.status === status;

        return matchesSearch && matchesStatus;
    });

    renderRecords(filtered);
}

// ========================================
// REALTIME
// ========================================

supabaseClient
    .channel("mining-records-realtime")
    .on("postgres_changes", { event: "*", schema: "public", table: "mining_records" }, payload => {
        console.log("Realtime update (Mining):", payload);
        loadRecords();
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "scraped_leads" }, payload => {
        console.log("Realtime update (Leads):", payload);
        loadCategoryAnalytics(); // Auto-update analytics if someone updates a lead status!
    })
    .subscribe();

// ========================================
// HELPERS
// ========================================

function formatDate(date) {
    if (!date) return "-";
    return new Date(date + "T00:00:00").toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

function escapeHTML(value) {
    if (!value) return "";
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// ========================================
// INITIAL LOAD
// ========================================

loadRecords();