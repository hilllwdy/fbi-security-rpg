// ============================================================================
// SENTINEL INTRANET — ISOLAMENTO DE ABAS & PORTAIS (CIDADÃO, ADVOGADO, PROMOTOR, JUIZ)
// ============================================================================

const EVIDENCE_BUCKET = "portal-evidence";
let activityCategoriesCache = [];
let myActivitiesCache = [];
let reviewQueueCache = [];
let citizenOccurrencesCache = [];
let defenseAuthCache = [];

function initSentinelPortalsAndTabs() {
    injectPortalLoginAndRegisterControls();
    injectDedicatedPortalTabs();
    bindStrictTabIsolation();
}

// ----------------------------------------------------------------------------
// 1. TELA DE LOGIN / CADASTRO: SELETOR DE PORTAL (CIDADÃO, ADVOGADO, PROMOTOR, JUIZ, AGENTE)
// ----------------------------------------------------------------------------
function injectPortalLoginAndRegisterControls() {
    // No formulário de registro
    const regForm = document.getElementById("form-register");
    if (regForm && !document.getElementById("reg-account-type")) {
        const box = document.createElement("div");
        box.id = "reg-portal-box";
        box.className = "bg-slate-950/90 border border-blue-500/40 rounded-xl p-3 space-y-2";
        box.innerHTML = `
            <label class="block text-[11px] font-mono-tech text-blue-300 uppercase font-bold">
                Perfil / Portal da Conta
            </label>
            <select id="reg-account-type" onchange="syncPortalDocField()"
                class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white font-mono-tech">
                <option value="agent">Agente / Policial</option>
                <option value="citizen">Cidadão</option>
                <option value="lawyer">Advogado (Defesa)</option>
                <option value="prosecutor">Promotor (Ministério Público)</option>
                <option value="judge">Juiz (Judiciário)</option>
            </select>
            <div id="reg-doc-wrap" class="hidden">
                <label id="reg-doc-label" class="block text-[10px] font-mono-tech text-slate-400 uppercase mb-1">Documento / Registro</label>
                <input type="text" id="reg-document-id" placeholder="CPF, OAB, Matrícula MP ou Magistratura"
                    class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono-tech">
            </div>
        `;
        regForm.insertBefore(box, regForm.firstChild);
    }

    // Atalho rápido de seleção de portal acima do formulário de login
    const loginForm = document.getElementById("form-login");
    if (loginForm && !document.getElementById("login-portal-selector")) {
        const loginBox = document.createElement("div");
        loginBox.id = "login-portal-selector";
        loginBox.className = "bg-slate-950/80 border border-slate-800 rounded-xl p-2.5 mb-3 space-y-1.5";
        loginBox.innerHTML = `
            <span class="block text-[10px] font-mono-tech text-slate-400 uppercase">Acesso ao Portal</span>
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[10px] font-mono-tech">
                <button type="button" data-portal="agent" onclick="selectLoginPortal('agent', this)" class="portal-pill px-2 py-1.5 rounded-lg bg-blue-600 text-white font-bold">Agente</button>
                <button type="button" data-portal="citizen" onclick="selectLoginPortal('citizen', this)" class="portal-pill px-2 py-1.5 rounded-lg bg-slate-900 text-slate-300 border border-slate-700">Cidadão</button>
                <button type="button" data-portal="lawyer" onclick="selectLoginPortal('lawyer', this)" class="portal-pill px-2 py-1.5 rounded-lg bg-slate-900 text-slate-300 border border-slate-700">Advogado</button>
                <button type="button" data-portal="prosecutor" onclick="selectLoginPortal('prosecutor', this)" class="portal-pill px-2 py-1.5 rounded-lg bg-slate-900 text-slate-300 border border-slate-700">Promotor</button>
                <button type="button" data-portal="judge" onclick="selectLoginPortal('judge', this)" class="portal-pill px-2 py-1.5 rounded-lg bg-slate-900 text-slate-300 border border-slate-700">Juiz</button>
            </div>
            <input type="hidden" id="login-intended-portal" value="agent">
        `;
        loginForm.parentNode.insertBefore(loginBox, loginForm);
    }
}

window.selectLoginPortal = function(portal, btnEl) {
    const hidden = document.getElementById("login-intended-portal");
    if (hidden) hidden.value = portal;

    document.querySelectorAll(".portal-pill").forEach(b => {
        b.className = "portal-pill px-2 py-1.5 rounded-lg bg-slate-900 text-slate-300 border border-slate-700";
    });
    if (btnEl) {
        btnEl.className = "portal-pill px-2 py-1.5 rounded-lg bg-blue-600 text-white font-bold";
    }
};

window.syncPortalDocField = function() {
    const type = document.getElementById("reg-account-type")?.value || "agent";
    const wrap = document.getElementById("reg-doc-wrap");
    const lbl = document.getElementById("reg-doc-label");
    if (!wrap || !lbl) return;

    if (type === "agent") {
        wrap.classList.add("hidden");
    } else if (type === "citizen") {
        wrap.classList.remove("hidden");
        lbl.textContent = "CPF / Documento Civil";
    } else if (type === "lawyer") {
        wrap.classList.remove("hidden");
        lbl.textContent = "Número da OAB";
    } else if (type === "prosecutor") {
        wrap.classList.remove("hidden");
        lbl.textContent = "Matrícula / Registro do Ministério Público";
    } else if (type === "judge") {
        wrap.classList.remove("hidden");
        lbl.textContent = "Matrícula / Registro da Magistratura";
    }
};

// ----------------------------------------------------------------------------
// 2. ISOLAMENTO ESTRITO DE ABAS (IMPEDE VAZAMENTO ENTRE ARSENAL, CHAT, FOLHA E PORTAIS)
// ----------------------------------------------------------------------------
function getAllTabPanels() {
    return Array.from(document.querySelectorAll("#app-screen main, [id^='workspace-'], [id^='tab-']"));
}

function hideAllPanelsExcept(activePanelId) {
    const panels = getAllTabPanels();
    panels.forEach(panel => {
        if (panel.id === activePanelId) {
            panel.classList.remove("hidden");
        } else {
            panel.classList.add("hidden");
        }
    });
}

function bindStrictTabIsolation() {
    // Garante que qualquer clique em botão de aba esconda os painéis de portais/produtividade
    document.addEventListener("click", (ev) => {
        const btn = ev.target.closest("aside nav button, [id^='nav-']");
        if (!btn || !btn.id) return;

        const mapByNavId = {
            "nav-productivity": "workspace-productivity",
            "nav-citizen-portal": "workspace-citizen-portal",
            "nav-police-citizen-queue": "workspace-police-citizen-queue",
            "nav-defense-portal": "workspace-defense-portal",
            "nav-prosecutor-portal": "workspace-prosecutor-portal",
            "nav-judge-portal": "workspace-judge-portal"
        };

        if (mapByNavId[btn.id]) {
            ev.preventDefault();
            ev.stopImmediatePropagation();
            openIsolatedTab(mapByNavId[btn.id]);
            return;
        }

        // Para abas nativas (arsenal, chat, occurrences, dossiers, leader, adm etc.), esconde os workspaces extras
        const nativeKey = btn.id.replace(/^nav-/, "");
        const candidateIds = [`workspace-${nativeKey}`, `tab-${nativeKey}`, `panel-${nativeKey}`];
        const foundNative = candidateIds.map(id => document.getElementById(id)).find(Boolean);

        setTimeout(() => {
            getAllTabPanels().forEach(p => {
                if (p.id.startsWith("workspace-") && !["workspace-productivity", "workspace-citizen-portal", "workspace-police-citizen-queue", "workspace-defense-portal", "workspace-prosecutor-portal", "workspace-judge-portal"].includes(p.id)) {
                    // Mantém o painel nativo ativo se foi aberto pelo código principal
                }
                if (["workspace-productivity", "workspace-citizen-portal", "workspace-police-citizen-queue", "workspace-defense-portal", "workspace-prosecutor-portal", "workspace-judge-portal"].includes(p.id)) {
                    p.classList.add("hidden");
                }
            });
            if (foundNative) foundNative.classList.remove("hidden");
        }, 0);
    }, true);
}

window.openIsolatedTab = async function(panelId) {
    hideAllPanelsExcept(panelId);

    if (panelId === "workspace-productivity") await loadProductivityTab();
    if (panelId === "workspace-citizen-portal" || panelId === "workspace-police-citizen-queue") await loadCitizenOccurrences();
    if (panelId === "workspace-defense-portal") await loadDefensePortalData();
    if (panelId === "workspace-prosecutor-portal") await loadProsecutorPortalData();
    if (panelId === "workspace-judge-portal") await loadJudgePortalData();

    if (typeof lucide !== "undefined") lucide.createIcons();
};

// ----------------------------------------------------------------------------
// 3. ABAS DEDICADAS NO MENU LATERAL E PAINÉIS ISOLADOS
// ----------------------------------------------------------------------------
function injectDedicatedPortalTabs() {
    const sidebarNav = document.querySelector("aside nav");
    const appContainer = document.querySelector("#app-screen > div.flex-1") || document.getElementById("app-screen");
    if (!sidebarNav || !appContainer || document.getElementById("nav-productivity")) return;

    sidebarNav.insertAdjacentHTML("beforeend", `
        <button type="button" id="nav-productivity"
            class="w-auto lg:w-full text-left px-3 py-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-900/70 flex items-center gap-2 transition">
            <i data-lucide="trending-up" class="w-4 h-4 shrink-0 text-amber-400"></i> <span>PRODUTIVIDADE (REP & SALÁRIO)</span>
        </button>
        <button type="button" id="nav-police-citizen-queue"
            class="w-auto lg:w-full text-left px-3 py-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-900/70 flex items-center gap-2 transition">
            <i data-lucide="inbox" class="w-4 h-4 shrink-0 text-emerald-400"></i> <span>BO CIDADÃOS</span>
        </button>
        <button type="button" id="nav-citizen-portal"
            class="w-auto lg:w-full text-left px-3 py-2 rounded-xl text-blue-300 hover:bg-slate-900/70 flex items-center gap-2 transition">
            <i data-lucide="user-check" class="w-4 h-4 shrink-0 text-blue-400"></i> <span>PORTAL DO CIDADÃO</span>
        </button>
        <button type="button" id="nav-defense-portal"
            class="w-auto lg:w-full text-left px-3 py-2 rounded-xl text-amber-300 hover:bg-slate-900/70 flex items-center gap-2 transition">
            <i data-lucide="scale" class="w-4 h-4 shrink-0 text-amber-400"></i> <span>PORTAL DA DEFESA (ADVOGADO)</span>
        </button>
        <button type="button" id="nav-prosecutor-portal"
            class="w-auto lg:w-full text-left px-3 py-2 rounded-xl text-purple-300 hover:bg-slate-900/70 flex items-center gap-2 transition">
            <i data-lucide="gavel" class="w-4 h-4 shrink-0 text-purple-400"></i> <span>PORTAL DO PROMOTOR (MP)</span>
        </button>
        <button type="button" id="nav-judge-portal"
            class="w-auto lg:w-full text-left px-3 py-2 rounded-xl text-cyan-300 hover:bg-slate-900/70 flex items-center gap-2 transition">
            <i data-lucide="landmark" class="w-4 h-4 shrink-0 text-cyan-400"></i> <span>PORTAL DO JUIZ (JUDICIÁRIO)</span>
        </button>
    `);

    appContainer.insertAdjacentHTML("beforeend", `
        <!-- ABA: PRODUTIVIDADE (EXCLUSIVAMENTE REP, SALÁRIO E ATIVIDADES) -->
        <main id="workspace-productivity" class="hidden flex-1 w-full p-4 sm:p-6 space-y-6">
            <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div class="glass-panel rounded-2xl p-4 border border-amber-500/40">
                    <span class="text-[10px] font-mono-tech text-amber-400 uppercase">Reputação (REP)</span>
                    <span id="agent-kpi-rep" class="text-2xl font-bold text-white font-mono-tech block mt-1">0 REP</span>
                </div>
                <div class="glass-panel rounded-2xl p-4 border border-slate-800">
                    <span class="text-[10px] font-mono-tech text-blue-400 uppercase">Salário-Base</span>
                    <span id="agent-kpi-base-salary" class="text-2xl font-bold text-white font-mono-tech block mt-1">R$ 0,00</span>
                </div>
                <div class="glass-panel rounded-2xl p-4 border border-slate-800">
                    <span class="text-[10px] font-mono-tech text-emerald-400 uppercase">Adicionais por Atividades</span>
                    <span id="agent-kpi-bonus-salary" class="text-2xl font-bold text-emerald-300 font-mono-tech block mt-1">+ R$ 0,00</span>
                </div>
                <div class="glass-panel rounded-2xl p-4 border border-emerald-500/50 bg-emerald-950/20">
                    <span class="text-[10px] font-mono-tech text-emerald-300 uppercase">Salário Previsto</span>
                    <span id="agent-kpi-total-salary" class="text-2xl font-bold text-white font-mono-tech block mt-1">R$ 0,00</span>
                </div>
            </section>

            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section class="lg:col-span-5 glass-panel rounded-2xl p-5 border border-slate-800 space-y-3 h-fit">
                    <h3 class="text-sm font-bold text-white uppercase">Enviar Atividade (PNG/JPG + OCR)</h3>
                    <form onsubmit="handleSubmitAgentActivity(event)" class="space-y-3">
                        <div>
                            <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Categoria</label>
                            <select id="act-category-select" required class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Título</label>
                            <input type="text" id="act-title" required class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                        </div>
                        <div>
                            <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Descrição</label>
                            <textarea id="act-description" rows="3" required class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></textarea>
                        </div>
                        <div>
                            <label class="block text-[11px] font-mono-tech text-amber-300 uppercase mb-1">Comprovante (PNG ou JPG)</label>
                            <input type="file" id="act-evidence-file" required accept="image/png,image/jpeg" class="w-full text-xs text-slate-300 bg-slate-950 border border-slate-700 rounded-xl p-1.5">
                        </div>
                        <button type="submit" id="btn-submit-activity" class="w-full accent-btn text-white font-semibold py-2.5 rounded-xl text-xs font-mono-tech uppercase">
                            PROCESSAR OCR & ENVIAR
                        </button>
                    </form>
                </section>

                <section class="lg:col-span-7 glass-panel rounded-2xl p-5 border border-slate-800 space-y-3">
                    <h3 class="text-sm font-bold text-white uppercase">Minhas Atividades, REP e Salário</h3>
                    <div id="agent-activities-history" class="space-y-2.5 max-h-[520px] overflow-y-auto"></div>
                </section>
            </div>

            <section id="productivity-command-section" class="hidden grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
                <div class="lg:col-span-7 glass-panel rounded-2xl p-5 border border-amber-500/30 space-y-3">
                    <h3 class="text-sm font-bold text-amber-300 uppercase">Conferência de Atividades (Comando / Admin)</h3>
                    <div id="leader-activities-review-list" class="space-y-3 max-h-[520px] overflow-y-auto"></div>
                </div>
                <div class="lg:col-span-5 space-y-5">
                    <div class="glass-panel rounded-2xl p-5 border border-slate-800 space-y-3">
                        <h3 class="text-xs font-mono-tech text-emerald-400 uppercase font-bold">REP & Adicional por Categoria</h3>
                        <div id="categories-config-list" class="space-y-2"></div>
                    </div>
                    <div class="glass-panel rounded-2xl p-5 border border-slate-800 space-y-3">
                        <h3 class="text-xs font-mono-tech text-blue-400 uppercase font-bold">Salário-Base por Agente</h3>
                        <div id="agents-salary-config-list" class="space-y-2 max-h-64 overflow-y-auto"></div>
                    </div>
                </div>
            </section>
        </main>

        <!-- ABA: PORTAL DO CIDADÃO -->
        <main id="workspace-citizen-portal" class="hidden flex-1 w-full p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section class="lg:col-span-5 glass-panel rounded-2xl p-5 border border-slate-800 space-y-4 h-fit">
                <h2 class="text-sm font-bold text-white uppercase">Registrar Boletim de Ocorrência (Cidadão)</h2>
                <form onsubmit="handleCreateCitizenOccurrence(event)" class="space-y-3">
                    <select id="cit-occ-type" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                        <option value="Furto / Roubo">Furto / Roubo</option>
                        <option value="Estelionato / Fraude">Estelionato / Fraude</option>
                        <option value="Ameaça / Extorsão">Ameaça / Extorsão</option>
                        <option value="Denúncia Criminal">Denúncia Criminal</option>
                    </select>
                    <input type="text" id="cit-occ-location" required placeholder="Local dos fatos" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                    <input type="text" id="cit-occ-involved" placeholder="Envolvidos" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                    <textarea id="cit-occ-narrative" rows="4" required placeholder="Relato detalhado..." class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></textarea>
                    <input type="file" id="cit-occ-files" multiple accept="image/*,.pdf" class="w-full text-xs text-slate-300 bg-slate-950 border border-slate-700 rounded-xl p-1.5">
                    <button type="submit" class="w-full accent-btn text-white font-semibold py-2.5 rounded-xl text-xs font-mono-tech uppercase">ENVIAR BOLETIM</button>
                </form>
            </section>
            <section class="lg:col-span-7 glass-panel rounded-2xl p-5 border border-slate-800 space-y-4">
                <h2 class="text-sm font-bold text-white uppercase">Meus Boletins Registrados</h2>
                <div id="citizen-own-occurrences-list" class="space-y-3 max-h-[600px] overflow-y-auto"></div>
            </section>
        </main>

        <!-- ABA: BO CIDADÃOS (POLÍCIA) -->
        <main id="workspace-police-citizen-queue" class="hidden flex-1 w-full p-4 sm:p-6 space-y-5">
            <div class="glass-panel rounded-2xl p-5 border border-slate-800 flex items-center justify-between">
                <h2 class="text-base font-bold text-white uppercase">Boletins Enviados por Cidadãos</h2>
                <button type="button" onclick="loadCitizenOccurrences()" class="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono-tech text-white">ATUALIZAR</button>
            </div>
            <div id="police-citizen-occurrences-list" class="grid grid-cols-1 md:grid-cols-2 gap-4"></div>
        </main>

        <!-- ABA: PORTAL DA DEFESA (ADVOGADO) -->
        <main id="workspace-defense-portal" class="hidden flex-1 w-full p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section class="lg:col-span-5 glass-panel rounded-2xl p-5 border border-slate-800 space-y-4 h-fit">
                <h2 class="text-sm font-bold text-amber-300 uppercase">Solicitar Vista / Habilitação (Advogado)</h2>
                <form onsubmit="handleRequestDefenseAccess(event)" class="space-y-3">
                    <select id="def-req-case-type" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                        <option value="dossier">Dossiê Investigativo</option>
                        <option value="occurrence">Inquérito / BO Policial</option>
                    </select>
                    <input type="text" id="def-req-case-id" required placeholder="UUID do Dossiê ou Protocolo" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono-tech">
                    <input type="text" id="def-req-order" required placeholder="Procuração / Despacho Judicial" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                    <button type="submit" class="w-full bg-amber-600 hover:bg-amber-500 text-white font-semibold py-2.5 rounded-xl text-xs font-mono-tech uppercase">SOLICITAR HABILITAÇÃO</button>
                </form>
            </section>
            <section class="lg:col-span-7 glass-panel rounded-2xl p-5 border border-slate-800 space-y-4">
                <h2 class="text-sm font-bold text-white uppercase">Processos Habilitados & Peticionamento</h2>
                <div id="defense-cases-list" class="space-y-4"></div>
            </section>
        </main>

        <!-- ABA: PORTAL DO PROMOTOR (MINISTÉRIO PÚBLICO) -->
        <main id="workspace-prosecutor-portal" class="hidden flex-1 w-full p-4 sm:p-6 space-y-4">
            <div class="glass-panel rounded-2xl p-5 border border-purple-500/30 space-y-3">
                <h2 class="text-base font-bold text-purple-300 uppercase">Portal do Ministério Público (Promotor)</h2>
                <p class="text-xs font-mono-tech text-slate-400">Acompanhamento de procedimentos, denúncias e manifestações ministeriais.</p>
                <div id="prosecutor-cases-list" class="space-y-3"></div>
            </div>
        </main>

        <!-- ABA: PORTAL DO JUIZ (JUDICIÁRIO) -->
        <main id="workspace-judge-portal" class="hidden flex-1 w-full p-4 sm:p-6 space-y-4">
            <div class="glass-panel rounded-2xl p-5 border border-cyan-500/30 space-y-3">
                <h2 class="text-base font-bold text-cyan-300 uppercase">Portal do Judiciário (Juiz)</h2>
                <p class="text-xs font-mono-tech text-slate-400">Decisões judiciais, autorizações de defesa e análise de autos.</p>
                <div id="judge-cases-list" class="space-y-3"></div>
            </div>
        </main>
    `);
}

// ----------------------------------------------------------------------------
// 4. FUNÇÕES DE DADOS (PRODUTIVIDADE, CIDADÃO, DEFESA, PROMOTOR E JUIZ)
// ----------------------------------------------------------------------------
async function extractTextWithOcr(imageFile) {
    if (typeof Tesseract === "undefined") return "[OCR indisponível — conferência manual]";
    try {
        const res = await Tesseract.recognize(imageFile, "por+eng");
        return (res?.data?.text || "").trim().replace(/\s+/g, " ").slice(0, 600) || "Sem texto detectado.";
    } catch (err) {
        return `Erro OCR: ${err.message}`;
    }
}

window.handleSubmitAgentActivity = async function(e) {
    e.preventDefault();
    const btn = document.getElementById("btn-submit-activity");
    const file = document.getElementById("act-evidence-file")?.files?.[0];
    if (!file || !["image/png", "image/jpeg"].includes(file.type)) {
        showToast("Envie uma imagem PNG ou JPG.");
        return;
    }
    btn.disabled = true;
    try {
        const ocrText = await extractTextWithOcr(file);
        const path = `activities/${currentUserProfile.id}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const { error: upErr } = await sbClient.storage.from(EVIDENCE_BUCKET).upload(path, file);
        if (upErr) { showToast(upErr.message); return; }

        const { error } = await sbClient.from("agent_activities").insert({
            agent_id: currentUserProfile.id,
            category_id: document.getElementById("act-category-select").value,
            title: document.getElementById("act-title").value.trim(),
            description: document.getElementById("act-description").value.trim(),
            evidence_path: path,
            evidence_name: file.name,
            evidence_mime: file.type,
            ocr_extracted_text: ocrText,
            status: "PENDENTE"
        });
        if (error) { showToast(error.message); return; }
        e.target.reset();
        await loadProductivityTab();
        showToast("Atividade enviada na aba Produtividade!");
    } finally {
        btn.disabled = false;
    }
};

window.loadProductivityTab = async function() {
    const canManage = typeof isLeaderOrSuprema === "function" && isLeaderOrSuprema();
    const cmdSection = document.getElementById("productivity-command-section");
    if (cmdSection) {
        cmdSection.classList.toggle("hidden", !canManage);
        cmdSection.classList.toggle("grid", canManage);
    }

    const [catsRes, actsRes, profRes] = await Promise.all([
        sbClient.from("activity_categories_config").select("*").eq("active", true).order("rep_points", { ascending: true }),
        sbClient.from("agent_activities").select("*, activity_categories_config(label, rep_points, salary_bonus)").eq("agent_id", currentUserProfile.id).order("created_at", { ascending: false }),
        sbClient.from("profiles").select("total_rep, base_salary").eq("id", currentUserProfile.id).single()
    ]);

    activityCategoriesCache = catsRes.data || [];
    myActivitiesCache = actsRes.data || [];

    const sel = document.getElementById("act-category-select");
    if (sel) {
        sel.innerHTML = activityCategoriesCache.map(c =>
            `<option value="${c.id}">${escapeHtml(c.label)} (+${c.rep_points} REP | +R$ ${Number(c.salary_bonus).toFixed(2)})</option>`
        ).join("");
    }

    const baseSalary = Number(profRes.data?.base_salary || 0);
    const totalRep = Number(profRes.data?.total_rep || 0);
    const approvedBonus = myActivitiesCache.filter(a => a.status === "APROVADA").reduce((acc, a) => acc + Number(a.bonus_awarded || 0), 0);

    document.getElementById("agent-kpi-rep").textContent = `${totalRep} REP`;
    document.getElementById("agent-kpi-base-salary").textContent = `R$ ${baseSalary.toFixed(2)}`;
    document.getElementById("agent-kpi-bonus-salary").textContent = `+ R$ ${approvedBonus.toFixed(2)}`;
    document.getElementById("agent-kpi-total-salary").textContent = `R$ ${(baseSalary + approvedBonus).toFixed(2)}`;

    document.getElementById("agent-activities-history").innerHTML = myActivitiesCache.length ? myActivitiesCache.map(a => `
        <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-1">
            <div class="flex justify-between text-xs">
                <span class="font-bold text-white">${escapeHtml(a.title)}</span>
                <span class="font-mono-tech text-amber-300">${escapeHtml(a.status)}</span>
            </div>
            <p class="text-[11px] font-mono-tech text-blue-300">${escapeHtml(a.activity_categories_config?.label || "")} • +${a.rep_awarded} REP | +R$ ${Number(a.bonus_awarded).toFixed(2)}</p>
            <p class="text-xs text-slate-300">${escapeHtml(a.description)}</p>
        </div>
    `).join("") : `<p class="text-xs text-slate-500">Nenhuma atividade registrada.</p>`;

    if (canManage) {
        await refreshProfilesDirectory(false);
        const { data: allActs } = await sbClient.from("agent_activities").select("*, activity_categories_config(label)").order("created_at", { ascending: false });
        reviewQueueCache = allActs || [];

        document.getElementById("leader-activities-review-list").innerHTML = reviewQueueCache.map(a => {
            const ag = allProfilesMap.get(a.agent_id);
            const isOwn = a.agent_id === currentUserProfile.id;
            return `
                <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-2">
                    <div class="flex justify-between text-xs">
                        <span class="font-bold text-white">@${escapeHtml(ag?.username || "agente")} • ${escapeHtml(a.title)}</span>
                        <span class="font-mono-tech text-amber-300">${escapeHtml(a.status)}</span>
                    </div>
                    <p class="text-[10px] font-mono-tech text-slate-400">OCR: ${escapeHtml(a.ocr_extracted_text || "-")}</p>
                    <div class="flex justify-between items-center">
                        <button type="button" onclick="downloadStorageFile('${EVIDENCE_BUCKET}', '${escapeHtml(a.evidence_path)}', '${escapeHtml(a.evidence_name)}')" class="px-2 py-1 rounded bg-slate-800 text-blue-300 text-[10px] font-mono-tech">PROVA</button>
                        ${a.status === "PENDENTE" && !isOwn ? `
                            <div class="flex gap-2">
                                <button type="button" onclick="decideAgentActivity('${a.id}', 'APROVADA')" class="px-2.5 py-1 rounded bg-emerald-600 text-white text-[10px] font-mono-tech">APROVAR</button>
                                <button type="button" onclick="decideAgentActivity('${a.id}', 'RECUSADA')" class="px-2.5 py-1 rounded bg-red-700 text-white text-[10px] font-mono-tech">RECUSAR</button>
                            </div>
                        ` : ""}
                    </div>
                </div>
            `;
        }).join("");

        document.getElementById("categories-config-list").innerHTML = activityCategoriesCache.map(c => `
            <div class="flex items-center gap-2 bg-slate-950 p-2 rounded-lg border border-slate-800 text-xs">
                <span class="flex-1 text-white truncate">${escapeHtml(c.label)}</span>
                <input type="number" id="cfg-rep-${c.id}" value="${c.rep_points}" class="w-16 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-amber-300 font-mono-tech">
                <input type="number" step="0.01" id="cfg-sal-${c.id}" value="${c.salary_bonus}" class="w-20 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-emerald-300 font-mono-tech">
                <button type="button" onclick="saveCategoryRule('${c.id}')" class="px-2 py-1 rounded bg-blue-600 text-white text-[10px] font-mono-tech">OK</button>
            </div>
        `).join("");

        const agents = Array.from(allProfilesMap.values()).filter(p => (p.account_type || "agent") === "agent");
        document.getElementById("agents-salary-config-list").innerHTML = agents.map(ag => `
            <div class="flex items-center gap-2 bg-slate-950 p-2 rounded-lg border border-slate-800 text-xs">
                <span class="flex-1 text-white truncate">@${escapeHtml(ag.username)}</span>
                <input type="number" step="0.01" id="base-sal-${ag.id}" value="${ag.base_salary || 5000}" class="w-24 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-emerald-300 font-mono-tech">
                <button type="button" onclick="saveAgentBaseSalary('${ag.id}')" class="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-mono-tech">SALVAR</button>
            </div>
        `).join("");
    }
};

window.decideAgentActivity = async function(actId, status) {
    const notes = status === "RECUSADA" ? (prompt("Motivo:") || "Recusado") : "Aprovado";
    const { error } = await sbClient.from("agent_activities").update({ status, reviewed_by: currentUserProfile.id, review_notes: notes }).eq("id", actId);
    if (error) { showToast(error.message); return; }
    await loadProductivityTab();
    showToast(`Atividade ${status}!`);
};

window.saveCategoryRule = async function(catId) {
    const rep = parseInt(document.getElementById(`cfg-rep-${catId}`).value, 10) || 0;
    const bonus = parseFloat(document.getElementById(`cfg-sal-${catId}`).value) || 0;
    const { error } = await sbClient.from("activity_categories_config").update({ rep_points: rep, salary_bonus: bonus, updated_by: currentUserProfile.id, updated_at: new Date().toISOString() }).eq("id", catId);
    if (error) { showToast(error.message); return; }
    showToast("Regra atualizada!");
};

window.saveAgentBaseSalary = async function(agentId) {
    const salary = parseFloat(document.getElementById(`base-sal-${agentId}`).value) || 0;
    const { error } = await sbClient.from("profiles").update({ base_salary: salary }).eq("id", agentId);
    if (error) { showToast(error.message); return; }
    showToast("Salário-base salvo!");
};

window.handleCreateCitizenOccurrence = async function(e) {
    e.preventDefault();
    const files = Array.from(document.getElementById("cit-occ-files")?.files || []);
    const uploadedPaths = [];
    for (const f of files) {
        const path = `citizen/${currentUserProfile.id}/${Date.now()}_${f.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const { error: upErr } = await sbClient.storage.from(EVIDENCE_BUCKET).upload(path, f);
        if (!upErr) uploadedPaths.push({ name: f.name, path });
    }
    const protocol = `CIT-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
    const { error } = await sbClient.from("citizen_occurrences").insert({
        protocol_number: protocol, citizen_id: currentUserProfile.id,
        incident_type: document.getElementById("cit-occ-type").value,
        location: document.getElementById("cit-occ-location").value.trim(),
        involved_parties: document.getElementById("cit-occ-involved").value.trim(),
        narrative: document.getElementById("cit-occ-narrative").value.trim(),
        attachment_paths: uploadedPaths
    });
    if (error) { showToast(error.message); return; }
    e.target.reset();
    await loadCitizenOccurrences();
    showToast(`BO ${protocol} enviado!`);
};

window.loadCitizenOccurrences = async function() {
    const { data } = await sbClient.from("citizen_occurrences").select("*").order("created_at", { ascending: false });
    citizenOccurrencesCache = data || [];

    const ownEl = document.getElementById("citizen-own-occurrences-list");
    if (ownEl) {
        ownEl.innerHTML = citizenOccurrencesCache.map(o => `
            <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-1">
                <div class="flex justify-between text-xs font-mono-tech">
                    <span class="text-amber-300 font-bold">${escapeHtml(o.protocol_number)}</span>
                    <span class="text-emerald-400">${escapeHtml(o.status)}</span>
                </div>
                <p class="text-xs font-bold text-white">${escapeHtml(o.incident_type)} — ${escapeHtml(o.location)}</p>
                <p class="text-xs text-slate-300">${escapeHtml(o.narrative)}</p>
            </div>
        `).join("") || `<p class="text-xs text-slate-500">Nenhum BO registrado.</p>`;
    }

    const polEl = document.getElementById("police-citizen-occurrences-list");
    if (polEl) {
        polEl.innerHTML = citizenOccurrencesCache.map(o => `
            <div class="glass-panel rounded-xl p-4 border border-slate-800 space-y-2">
                <div class="flex justify-between text-xs font-mono-tech">
                    <span class="text-amber-300 font-bold">${escapeHtml(o.protocol_number)}</span>
                    <span class="text-blue-300">${escapeHtml(o.status)}</span>
                </div>
                <p class="text-sm font-bold text-white">${escapeHtml(o.incident_type)} • ${escapeHtml(o.location)}</p>
                <p class="text-xs text-slate-300">${escapeHtml(o.narrative)}</p>
                <div class="flex gap-2">
                    <button type="button" onclick="updateCitizenOccStatus('${o.id}', 'EM ANÁLISE')" class="px-2.5 py-1 rounded bg-blue-600 text-white text-[10px] font-mono-tech">EM ANÁLISE</button>
                    <button type="button" onclick="updateCitizenOccStatus('${o.id}', 'CONVERTIDO EM BO/IP')" class="px-2.5 py-1 rounded bg-emerald-600 text-white text-[10px] font-mono-tech">INSTAURAR BO/IP</button>
                </div>
            </div>
        `).join("");
    }
};

window.updateCitizenOccStatus = async function(id, status) {
    const notes = prompt("Encaminhamento policial:") || "Analisado.";
    await sbClient.from("citizen_occurrences").update({ status, police_notes: notes, assigned_agent_id: currentUserProfile.id }).eq("id", id);
    await loadCitizenOccurrences();
    showToast(`BO atualizado: ${status}`);
};

window.handleRequestDefenseAccess = async function(e) {
    e.preventDefault();
    const caseType = document.getElementById("def-req-case-type").value;
    const rawRef = document.getElementById("def-req-case-id").value.trim();
    const orderRef = document.getElementById("def-req-order").value.trim();
    const { error } = await sbClient.from("defense_authorizations").insert({
        case_type: caseType,
        case_id: rawRef,
        case_title: `${caseType.toUpperCase()} • ${rawRef}`,
        lawyer_id: currentUserProfile.id,
        judicial_order_ref: orderRef,
        status: "SOLICITADO"
    });
    if (error) { showToast(error.message); return; }
    e.target.reset();
    await loadDefensePortalData();
    showToast("Solicitação enviada!");
};

window.loadDefensePortalData = async function() {
    const { data } = await sbClient.from("defense_authorizations").select("*").eq("lawyer_id", currentUserProfile.id);
    const el = document.getElementById("defense-cases-list");
    if (!el) return;
    el.innerHTML = (data || []).map(a => `
        <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 flex justify-between items-center text-xs">
            <span class="font-bold text-white">${escapeHtml(a.case_title)}</span>
            <span class="font-mono-tech text-amber-300">${escapeHtml(a.status)}</span>
        </div>
    `).join("") || `<p class="text-xs text-slate-500">Nenhum processo vinculado.</p>`;
};

window.loadProsecutorPortalData = async function() {
    const el = document.getElementById("prosecutor-cases-list");
    if (!el) return;
    const { data } = await sbClient.from("citizen_occurrences").select("*").order("created_at", { ascending: false });
    el.innerHTML = (data || []).map(o => `
        <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 text-xs space-y-1">
            <span class="font-mono-tech text-purple-300 font-bold">${escapeHtml(o.protocol_number)} • ${escapeHtml(o.status)}</span>
            <p class="text-white font-bold">${escapeHtml(o.incident_type)}</p>
            <p class="text-slate-300">${escapeHtml(o.narrative)}</p>
        </div>
    `).join("") || `<p class="text-xs text-slate-500">Sem registros para análise ministerial.</p>`;
};

window.loadJudgePortalData = async function() {
    const el = document.getElementById("judge-cases-list");
    if (!el) return;
    const { data } = await sbClient.from("defense_authorizations").select("*").order("created_at", { ascending: false });
    el.innerHTML = (data || []).map(d => `
        <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 flex justify-between items-center text-xs">
            <div>
                <p class="font-bold text-white">${escapeHtml(d.case_title)}</p>
                <p class="text-[10px] font-mono-tech text-slate-400">Despacho: ${escapeHtml(d.judicial_order_ref || "-")}</p>
            </div>
            <span class="font-mono-tech text-cyan-300">${escapeHtml(d.status)}</span>
        </div>
    `).join("") || `<p class="text-xs text-slate-500">Sem autos em pauta judicial.</p>`;
};

initSentinelPortalsAndTabs();
