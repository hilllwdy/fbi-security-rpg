// ============================================================================
// SENTINEL INTRANET — MÓDULOS ETAPA 7 (ABAS DEDICADAS & PRODUTIVIDADE UNIFICADA)
// ============================================================================

const EVIDENCE_BUCKET = "portal-evidence";
let activityCategoriesCache = [];
let myActivitiesCache = [];
let reviewQueueCache = [];
let citizenOccurrencesCache = [];
let defenseAuthCache = [];

function initStage7Extensions() {
    injectAccountTypeSelectorInRegister();
    injectStage7TabsAndWorkspaces();
}

function injectAccountTypeSelectorInRegister() {
    const regForm = document.getElementById("form-register");
    if (!regForm || document.getElementById("reg-account-type")) return;

    const wrapper = document.createElement("div");
    wrapper.className = "bg-slate-950/90 border border-blue-500/40 rounded-xl p-3 space-y-2";
    wrapper.innerHTML = `
        <label class="block text-[11px] font-mono-tech text-blue-300 uppercase font-bold">
            Tipo de Conta / Portal de Acesso
        </label>
        <select id="reg-account-type" onchange="onRegAccountTypeChange()"
            class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white font-mono-tech">
            <option value="agent">AGENTE POLICIAL / FEDERAL (USDOJ / CID / HRT)</option>
            <option value="citizen">CIDADÃO (Portal de Registro de Ocorrências)</option>
            <option value="lawyer">ADVOGADO / DEFESA (Portal Judicial & Processual)</option>
        </select>
        <div id="reg-doc-id-box" class="hidden">
            <label id="reg-doc-id-label" class="block text-[10px] font-mono-tech text-slate-400 uppercase mb-1">CPF / Documento de Identificação</label>
            <input type="text" id="reg-document-id" placeholder="Ex: 000.000.000-00 ou OAB/UF 00000"
                class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono-tech">
        </div>
    `;
    regForm.insertBefore(wrapper, regForm.firstChild);
}

window.onRegAccountTypeChange = function() {
    const type = document.getElementById("reg-account-type")?.value || "agent";
    const docBox = document.getElementById("reg-doc-id-box");
    const docLbl = document.getElementById("reg-doc-id-label");
    const divSel = document.getElementById("reg-division");

    if (type === "citizen") {
        docBox.classList.remove("hidden");
        docLbl.textContent = "CPF ou Documento Civil (Obrigatório)";
        if (divSel) divSel.closest("div").classList.add("hidden");
    } else if (type === "lawyer") {
        docBox.classList.remove("hidden");
        docLbl.textContent = "Registro OAB (Ex: OAB/SP 123.456)";
        if (divSel) divSel.closest("div").classList.add("hidden");
    } else {
        docBox.classList.add("hidden");
        if (divSel) divSel.closest("div").classList.remove("hidden");
    }
};

const _origHydrate = hydrateAuthenticatedSession;
hydrateAuthenticatedSession = async function(authUser) {
    const selectedType = document.getElementById("reg-account-type")?.value;
    const docId = document.getElementById("reg-document-id")?.value?.trim();

    if (selectedType && selectedType !== "agent") {
        await sbClient.from("profiles").update({
            account_type: selectedType,
            document_id: docId || null,
            rank: selectedType === "citizen" ? "Cidadão Registrado" : "Advogado Constituído",
            division: selectedType === "citizen" ? "PORTAL DO CIDADÃO" : "DEFESA / OAB"
        }).eq("id", authUser.id);
    }

    await _origHydrate(authUser);
    applyRoleBasedNavigation();
};

function applyRoleBasedNavigation() {
    if (!currentUserProfile) return;
    const accType = currentUserProfile.account_type || "agent";
    const canManage = typeof isLeaderOrSuprema === "function" && isLeaderOrSuprema();

    const policeOnlyNavs = ["nav-dossiers", "nav-occurrences", "nav-fbidocs", "nav-arsenal", "nav-chat", "nav-comms", "nav-productivity", "nav-police-citizen-queue"];
    policeOnlyNavs.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle("hidden", accType !== "agent");
    });

    const citizenNav = document.getElementById("nav-citizen-portal");
    const defenseNav = document.getElementById("nav-defense-portal");
    const defenseAuthNav = document.getElementById("nav-defense-auth");

    if (citizenNav) citizenNav.classList.toggle("hidden", accType !== "citizen");
    if (defenseNav) defenseNav.classList.toggle("hidden", accType !== "lawyer");
    if (defenseAuthNav) defenseAuthNav.classList.toggle("hidden", !(accType === "agent" && canManage));

    if (accType === "citizen") {
        switchStage7Tab("citizen-portal");
    } else if (accType === "lawyer") {
        switchStage7Tab("defense-portal");
    }
}

function injectStage7TabsAndWorkspaces() {
    const sidebarNav = document.querySelector("aside nav");
    const appShell = document.querySelector("#app-screen > div.flex-1");
    if (!sidebarNav || !appShell || document.getElementById("nav-productivity")) return;

    sidebarNav.insertAdjacentHTML("beforeend", `
        <button type="button" onclick="switchStage7Tab('productivity')" id="nav-productivity"
            class="w-auto lg:w-full text-left px-3 py-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-900/70 flex items-center gap-2 transition">
            <i data-lucide="trending-up" class="w-4 h-4 shrink-0 text-amber-400"></i> <span>PRODUTIVIDADE</span>
        </button>
        <button type="button" onclick="switchStage7Tab('police-citizen-queue')" id="nav-police-citizen-queue"
            class="w-auto lg:w-full text-left px-3 py-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-900/70 flex items-center gap-2 transition">
            <i data-lucide="inbox" class="w-4 h-4 shrink-0 text-emerald-400"></i> <span>BO CIDADÃOS</span>
        </button>
        <button type="button" onclick="switchStage7Tab('defense-auth')" id="nav-defense-auth"
            class="hidden w-auto lg:w-full text-left px-3 py-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-900/70 flex items-center gap-2 transition">
            <i data-lucide="shield-check" class="w-4 h-4 shrink-0 text-amber-400"></i> <span>AUTORIZAÇÕES DEFESA</span>
        </button>
        <button type="button" onclick="switchStage7Tab('citizen-portal')" id="nav-citizen-portal"
            class="hidden w-auto lg:w-full text-left px-3 py-2 rounded-xl text-blue-300 hover:bg-slate-900/70 flex items-center gap-2 transition">
            <i data-lucide="file-warning" class="w-4 h-4 shrink-0 text-blue-400"></i> <span>PORTAL DO CIDADÃO</span>
        </button>
        <button type="button" onclick="switchStage7Tab('defense-portal')" id="nav-defense-portal"
            class="hidden w-auto lg:w-full text-left px-3 py-2 rounded-xl text-amber-300 hover:bg-slate-900/70 flex items-center gap-2 transition">
            <i data-lucide="scale" class="w-4 h-4 shrink-0 text-amber-400"></i> <span>PORTAL DA DEFESA</span>
        </button>
    `);

    appShell.insertAdjacentHTML("beforeend", `
        <!-- ABA EXCLUSIVA: PRODUTIVIDADE (REP, SALÁRIO, ATIVIDADES, OCR & CONFERÊNCIA) -->
        <main id="workspace-productivity" class="hidden flex-1 w-full p-4 sm:p-6 space-y-6">
            <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div class="glass-panel rounded-2xl p-4 border border-amber-500/40">
                    <span class="text-[10px] font-mono-tech text-amber-400 uppercase">Reputação (REP) Total</span>
                    <span id="agent-kpi-rep" class="text-2xl font-bold text-white font-mono-tech block mt-1">0 REP</span>
                </div>
                <div class="glass-panel rounded-2xl p-4 border border-slate-800">
                    <span class="text-[10px] font-mono-tech text-blue-400 uppercase">Salário-Base</span>
                    <span id="agent-kpi-base-salary" class="text-2xl font-bold text-white font-mono-tech block mt-1">R$ 0,00</span>
                </div>
                <div class="glass-panel rounded-2xl p-4 border border-slate-800">
                    <span class="text-[10px] font-mono-tech text-emerald-400 uppercase">Adicional por Atividades</span>
                    <span id="agent-kpi-bonus-salary" class="text-2xl font-bold text-emerald-300 font-mono-tech block mt-1">+ R$ 0,00</span>
                </div>
                <div class="glass-panel rounded-2xl p-4 border border-emerald-500/50 bg-emerald-950/20">
                    <span class="text-[10px] font-mono-tech text-emerald-300 uppercase">Salário Total Previsto</span>
                    <span id="agent-kpi-total-salary" class="text-2xl font-bold text-white font-mono-tech block mt-1">R$ 0,00</span>
                </div>
            </section>

            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section class="lg:col-span-5 glass-panel rounded-2xl p-5 border border-slate-800 space-y-3 h-fit">
                    <h3 class="text-sm font-bold text-white uppercase">Enviar Atividade com Prova (PNG/JPG + OCR)</h3>
                    <form onsubmit="handleSubmitAgentActivity(event)" class="space-y-3">
                        <div>
                            <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Tipo de Atividade</label>
                            <select id="act-category-select" required class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></select>
                        </div>
                        <div>
                            <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Título da Atividade</label>
                            <input type="text" id="act-title" required placeholder="Ex: Relatório de Serviço • Operação Norte"
                                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                        </div>
                        <div>
                            <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Descrição</label>
                            <textarea id="act-description" rows="3" required placeholder="Descreva a execução da atividade..."
                                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></textarea>
                        </div>
                        <div>
                            <label class="block text-[11px] font-mono-tech text-amber-300 uppercase mb-1">Imagem Comprovante (PNG ou JPG)</label>
                            <input type="file" id="act-evidence-file" required accept="image/png,image/jpeg"
                                class="w-full text-xs text-slate-300 bg-slate-950 border border-amber-500/40 rounded-xl p-1.5">
                        </div>
                        <button type="submit" id="btn-submit-activity" class="w-full accent-btn text-white font-semibold py-2.5 rounded-xl text-xs font-mono-tech uppercase">
                            LER IMAGEM (OCR) & ENVIAR
                        </button>
                    </form>
                </section>

                <section class="lg:col-span-7 glass-panel rounded-2xl p-5 border border-slate-800 space-y-3">
                    <h3 class="text-sm font-bold text-white uppercase">Minhas Atividades, REP e Acréscimos Salariais</h3>
                    <div id="agent-activities-history" class="space-y-2.5 max-h-[520px] overflow-y-auto"></div>
                </section>
            </div>

            <!-- BLOCO DE CONFERÊNCIA & REGRAS DE REP/SALÁRIO (EXCLUSIVO LÍDERES/ADMIN DENTRO DE PRODUTIVIDADE) -->
            <section id="productivity-command-section" class="hidden grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
                <div class="lg:col-span-7 glass-panel rounded-2xl p-5 border border-amber-500/30 space-y-3">
                    <div class="flex items-center justify-between">
                        <h3 class="text-sm font-bold text-amber-300 uppercase">Conferência de Atividades Pendentes (REP & Salário)</h3>
                        <button type="button" onclick="loadProductivityTab()" class="text-xs font-mono-tech text-slate-300 underline">Atualizar</button>
                    </div>
                    <div id="leader-activities-review-list" class="space-y-3 max-h-[520px] overflow-y-auto"></div>
                </div>

                <div class="lg:col-span-5 space-y-5">
                    <div class="glass-panel rounded-2xl p-5 border border-slate-800 space-y-3">
                        <h3 class="text-xs font-mono-tech text-emerald-400 uppercase font-bold">Regras de REP e Adicional por Categoria</h3>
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
                <h2 class="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <i data-lucide="file-plus" class="w-4 h-4 text-blue-400"></i> Registrar Boletim de Ocorrência
                </h2>
                <form onsubmit="handleCreateCitizenOccurrence(event)" class="space-y-3">
                    <div>
                        <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Natureza da Ocorrência</label>
                        <select id="cit-occ-type" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                            <option value="Furto / Roubo">Furto / Roubo</option>
                            <option value="Estelionato / Fraude">Estelionato / Fraude</option>
                            <option value="Ameaça / Extorsão">Ameaça / Extorsão</option>
                            <option value="Desaparecimento">Desaparecimento</option>
                            <option value="Denúncia Criminal">Denúncia Criminal</option>
                            <option value="Outros Fatos">Outros Fatos</option>
                        </select>
                    </div>
                    <div>
                        <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Local dos Fatos</label>
                        <input type="text" id="cit-occ-location" required placeholder="Endereço, bairro ou referência"
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                    </div>
                    <div>
                        <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Envolvidos / Testemunhas</label>
                        <input type="text" id="cit-occ-involved" placeholder="Nomes, características ou veículos"
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                    </div>
                    <div>
                        <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Relato Detalhado</label>
                        <textarea id="cit-occ-narrative" rows="4" required placeholder="Descreva o ocorrido..."
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></textarea>
                    </div>
                    <div>
                        <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Anexar Imagens ou Documentos</label>
                        <input type="file" id="cit-occ-files" multiple accept="image/*,.pdf"
                            class="w-full text-xs text-slate-300 bg-slate-950 border border-slate-700 rounded-xl p-1.5">
                    </div>
                    <button type="submit" class="w-full accent-btn text-white font-semibold py-2.5 rounded-xl text-xs font-mono-tech uppercase">
                        ENVIAR BOLETIM À POLÍCIA
                    </button>
                </form>
            </section>
            <section class="lg:col-span-7 glass-panel rounded-2xl p-5 border border-slate-800 space-y-4">
                <h2 class="text-sm font-bold text-white uppercase tracking-wider">Meus Boletins Registrados</h2>
                <div id="citizen-own-occurrences-list" class="space-y-3 max-h-[600px] overflow-y-auto"></div>
            </section>
        </main>

        <!-- ABA: BO CIDADÃOS (ANÁLISE POLICIAL) -->
        <main id="workspace-police-citizen-queue" class="hidden flex-1 w-full p-4 sm:p-6 space-y-5">
            <div class="glass-panel rounded-2xl p-5 border border-slate-800 flex items-center justify-between">
                <div>
                    <h2 class="text-base font-bold text-white uppercase">Ocorrências Enviadas pelo Portal do Cidadão</h2>
                    <p class="text-xs font-mono-tech text-slate-400">Analise relatos e dê encaminhamento policial.</p>
                </div>
                <button type="button" onclick="loadCitizenOccurrences()" class="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono-tech text-white">ATUALIZAR</button>
            </div>
            <div id="police-citizen-occurrences-list" class="grid grid-cols-1 md:grid-cols-2 gap-4"></div>
        </main>

        <!-- ABA: PORTAL DA DEFESA -->
        <main id="workspace-defense-portal" class="hidden flex-1 w-full p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section class="lg:col-span-5 glass-panel rounded-2xl p-5 border border-slate-800 space-y-4 h-fit">
                <h2 class="text-sm font-bold text-white uppercase flex items-center gap-2">
                    <i data-lucide="key" class="w-4 h-4 text-amber-400"></i> Solicitar Habilitação em Processo
                </h2>
                <form onsubmit="handleRequestDefenseAccess(event)" class="space-y-3">
                    <div>
                        <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Tipo de Procedimento</label>
                        <select id="def-req-case-type" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                            <option value="dossier">Dossiê Investigativo</option>
                            <option value="occurrence">Inquérito / Auto / BO Policial</option>
                        </select>
                    </div>
                    <div>
                        <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">ID ou Protocolo do Processo</label>
                        <input type="text" id="def-req-case-id" required placeholder="UUID do Dossiê ou Protocolo"
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono-tech">
                    </div>
                    <div>
                        <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Despacho Judicial / Procuração</label>
                        <input type="text" id="def-req-order" required placeholder="Ex: Despacho Juízo nº 402/2026"
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                    </div>
                    <button type="submit" class="w-full bg-amber-600 hover:bg-amber-500 text-white font-semibold py-2.5 rounded-xl text-xs font-mono-tech uppercase">
                        SOLICITAR ACESSO PROCESSUAL
                    </button>
                </form>
            </section>
            <section class="lg:col-span-7 glass-panel rounded-2xl p-5 border border-slate-800 space-y-4">
                <h2 class="text-sm font-bold text-white uppercase">Processos Habilitados & Peticionamento</h2>
                <div id="defense-cases-list" class="space-y-4"></div>
            </section>
        </main>

        <!-- ABA: AUTORIZAÇÕES DEFESA (COMANDO / ADMIN) -->
        <main id="workspace-defense-auth" class="hidden flex-1 w-full p-4 sm:p-6 space-y-4">
            <div class="glass-panel rounded-2xl p-5 border border-slate-800 space-y-3">
                <h2 class="text-sm font-bold text-amber-300 uppercase">Solicitações de Vista Processual (Advogados)</h2>
                <div id="leader-defense-requests-list" class="grid grid-cols-1 md:grid-cols-2 gap-3"></div>
            </div>
        </main>
    `);
}

window.switchStage7Tab = async function(tab) {
    const nativeTabs = ["dossiers", "occurrences", "fbidocs", "chat", "comms", "arsenal", "profile", "support", "adm", "leader"];
    const stage7Tabs = ["productivity", "citizen-portal", "police-citizen-queue", "defense-portal", "defense-auth"];

    [...nativeTabs, ...stage7Tabs].forEach(t => {
        const p = document.getElementById(`workspace-${t}`);
        if (p) p.classList.toggle("hidden", t !== tab);
    });

    if (tab === "productivity") await loadProductivityTab();
    if (tab === "citizen-portal" || tab === "police-citizen-queue") await loadCitizenOccurrences();
    if (tab === "defense-portal") await loadDefensePortalData();
    if (tab === "defense-auth") await loadDefenseAuthTab();
    lucide.createIcons();
};

async function extractTextWithOcr(imageFile) {
    if (typeof Tesseract === "undefined") {
        return "[OCR não carregado no navegador — conferência visual manual obrigatória]";
    }
    try {
        const result = await Tesseract.recognize(imageFile, "por+eng");
        const cleanText = (result?.data?.text || "").trim().replace(/\s+/g, " ");
        return cleanText ? cleanText.slice(0, 600) : "Nenhum texto legível detectado na imagem.";
    } catch (err) {
        return `Falha na leitura OCR: ${err.message}`;
    }
}

window.handleSubmitAgentActivity = async function(e) {
    e.preventDefault();
    const btn = document.getElementById("btn-submit-activity");
    const file = document.getElementById("act-evidence-file")?.files?.[0];

    if (!file || !["image/png", "image/jpeg"].includes(file.type)) {
        showToast("Anexo obrigatório em formato PNG ou JPG.");
        return;
    }

    btn.disabled = true;
    showToast("Lendo imagem via OCR e enviando atividade...");

    try {
        const ocrText = await extractTextWithOcr(file);
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const storagePath = `activities/${currentUserProfile.id}/${Date.now()}_${safeName}`;

        const { error: upErr } = await sbClient.storage.from(EVIDENCE_BUCKET).upload(storagePath, file);
        if (upErr) { showToast(`Erro no upload: ${upErr.message}`); return; }

        const { error } = await sbClient.from("agent_activities").insert({
            agent_id: currentUserProfile.id,
            category_id: document.getElementById("act-category-select").value,
            title: document.getElementById("act-title").value.trim(),
            description: document.getElementById("act-description").value.trim(),
            evidence_path: storagePath,
            evidence_name: file.name,
            evidence_mime: file.type,
            ocr_extracted_text: ocrText,
            status: "PENDENTE"
        });

        if (error) { showToast(`Erro ao enviar: ${error.message}`); return; }
        e.target.reset();
        await loadProductivityTab();
        showToast("Atividade enviada para conferência na aba Produtividade!");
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
    const approvedBonus = myActivitiesCache
        .filter(a => a.status === "APROVADA")
        .reduce((acc, a) => acc + Number(a.bonus_awarded || 0), 0);

    document.getElementById("agent-kpi-rep").textContent = `${totalRep} REP`;
    document.getElementById("agent-kpi-base-salary").textContent = `R$ ${baseSalary.toFixed(2)}`;
    document.getElementById("agent-kpi-bonus-salary").textContent = `+ R$ ${approvedBonus.toFixed(2)}`;
    document.getElementById("agent-kpi-total-salary").textContent = `R$ ${(baseSalary + approvedBonus).toFixed(2)}`;

    document.getElementById("agent-activities-history").innerHTML = myActivitiesCache.length ? myActivitiesCache.map(a => `
        <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold text-white">${escapeHtml(a.title)}</span>
                <span class="text-[10px] font-mono-tech px-2 py-0.5 rounded ${
                    a.status === "APROVADA" ? "bg-emerald-950 text-emerald-300" :
                    a.status === "RECUSADA" ? "bg-red-950 text-red-300" : "bg-amber-950 text-amber-300"
                }">${escapeHtml(a.status)}</span>
            </div>
            <p class="text-[11px] font-mono-tech text-blue-300">${escapeHtml(a.activity_categories_config?.label || "")} • ${
                a.status === "APROVADA" ? `+${a.rep_awarded} REP | +R$ ${Number(a.bonus_awarded).toFixed(2)}` : "Aguardando conferência"
            }</p>
            <p class="text-xs text-slate-300">${escapeHtml(a.description)}</p>
        </div>
    `).join("") : `<p class="text-xs font-mono-tech text-slate-500">Nenhuma atividade enviada.</p>`;

    if (canManage) {
        await refreshProfilesDirectory(false);
        const { data: allActs } = await sbClient
            .from("agent_activities")
            .select("*, activity_categories_config(label, rep_points, salary_bonus)")
            .order("created_at", { ascending: false });
        reviewQueueCache = allActs || [];

        document.getElementById("leader-activities-review-list").innerHTML = reviewQueueCache.map(a => {
            const ag = allProfilesMap.get(a.agent_id);
            const isOwn = a.agent_id === currentUserProfile.id;
            return `
                <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2">
                    <div class="flex items-center justify-between">
                        <span class="text-xs font-bold text-white">${escapeHtml(ag?.name || "Agente")} (@${escapeHtml(ag?.username || "")})</span>
                        <span class="text-[10px] font-mono-tech text-amber-300">${escapeHtml(a.status)}</span>
                    </div>
                    <p class="text-[11px] font-mono-tech text-blue-300">${escapeHtml(a.activity_categories_config?.label)} • ${escapeHtml(a.title)}</p>
                    <p class="text-xs text-slate-300">${escapeHtml(a.description)}</p>
                    <div class="bg-slate-900 p-2 rounded-lg border border-slate-800 text-[10px] font-mono-tech text-slate-400">
                        <strong>OCR:</strong> ${escapeHtml(a.ocr_extracted_text || "Sem texto")}
                    </div>
                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <button type="button" onclick="downloadStorageFile('${EVIDENCE_BUCKET}', '${escapeHtml(a.evidence_path)}', '${escapeHtml(a.evidence_name)}')"
                            class="px-2.5 py-1 rounded bg-slate-800 text-blue-300 text-[10px] font-mono-tech">COMPROVANTE (${escapeHtml(a.evidence_name)})</button>
                        ${a.status === "PENDENTE" && !isOwn ? `
                            <div class="flex gap-2">
                                <button type="button" onclick="decideAgentActivity('${a.id}', 'APROVADA')" class="px-3 py-1 rounded bg-emerald-600 text-white text-[10px] font-mono-tech">APROVAR</button>
                                <button type="button" onclick="decideAgentActivity('${a.id}', 'RECUSADA')" class="px-3 py-1 rounded bg-red-700 text-white text-[10px] font-mono-tech">RECUSAR</button>
                            </div>
                        ` : (isOwn ? `<span class="text-[10px] font-mono-tech text-red-400">Autoaprovação bloqueada</span>` : "")}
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
    const notes = status === "RECUSADA" ? (prompt("Motivo da recusa:") || "Comprovante insuficiente") : "Validado pelo Comando";
    const { error } = await sbClient.from("agent_activities").update({
        status, reviewed_by: currentUserProfile.id, review_notes: notes
    }).eq("id", actId);
    if (error) { showToast(`Erro: ${error.message}`); return; }
    await loadProductivityTab();
    showToast(`Atividade ${status}. REP e salário atualizados!`);
};

window.saveCategoryRule = async function(catId) {
    const rep = parseInt(document.getElementById(`cfg-rep-${catId}`).value, 10) || 0;
    const bonus = parseFloat(document.getElementById(`cfg-sal-${catId}`).value) || 0;
    const { error } = await sbClient.from("activity_categories_config").update({
        rep_points: rep, salary_bonus: bonus, updated_by: currentUserProfile.id, updated_at: new Date().toISOString()
    }).eq("id", catId);
    if (error) { showToast(error.message); return; }
    await logLeaderAction(`Alterou regra de categoria (${rep} REP / R$ ${bonus.toFixed(2)})`);
    showToast("Regras de REP e salário atualizadas!");
};

window.saveAgentBaseSalary = async function(agentId) {
    const salary = parseFloat(document.getElementById(`base-sal-${agentId}`).value) || 0;
    const { error } = await sbClient.from("profiles").update({ base_salary: salary }).eq("id", agentId);
    if (error) { showToast(error.message); return; }
    await logLeaderAction(`Alterou salário-base do agente ${agentId} para R$ ${salary.toFixed(2)}`);
    showToast("Salário-base atualizado!");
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
    if (error) { showToast(`Erro: ${error.message}`); return; }
    e.target.reset();
    await loadCitizenOccurrences();
    showToast(`Boletim ${protocol} enviado!`);
};

window.loadCitizenOccurrences = async function() {
    const { data } = await sbClient.from("citizen_occurrences").select("*").order("created_at", { ascending: false });
    citizenOccurrencesCache = data || [];

    const ownEl = document.getElementById("citizen-own-occurrences-list");
    if (ownEl) {
        ownEl.innerHTML = citizenOccurrencesCache.map(o => `
            <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-1.5">
                <div class="flex justify-between text-xs font-mono-tech">
                    <span class="text-amber-300 font-bold">${escapeHtml(o.protocol_number)}</span>
                    <span class="text-emerald-400">${escapeHtml(o.status)}</span>
                </div>
                <p class="text-xs font-bold text-white">${escapeHtml(o.incident_type)} — ${escapeHtml(o.location)}</p>
                <p class="text-xs text-slate-300">${escapeHtml(o.narrative)}</p>
                ${o.police_notes ? `<p class="text-[11px] text-blue-300 bg-blue-950/30 p-2 rounded">Despacho: ${escapeHtml(o.police_notes)}</p>` : ""}
            </div>
        `).join("") || `<p class="text-xs text-slate-500">Nenhuma ocorrência registrada.</p>`;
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
                <div class="flex gap-2 pt-2">
                    <button type="button" onclick="updateCitizenOccStatus('${o.id}', 'EM ANÁLISE')" class="px-2.5 py-1 rounded bg-blue-600 text-white text-[10px] font-mono-tech">EM ANÁLISE</button>
                    <button type="button" onclick="updateCitizenOccStatus('${o.id}', 'CONVERTIDO EM BO/IP')" class="px-2.5 py-1 rounded bg-emerald-600 text-white text-[10px] font-mono-tech">INSTAURAR BO/IP</button>
                </div>
            </div>
        `).join("");
    }
};

window.updateCitizenOccStatus = async function(id, status) {
    const notes = prompt("Despacho policial:") || "Analisado pela equipe.";
    await sbClient.from("citizen_occurrences").update({
        status, police_notes: notes, assigned_agent_id: currentUserProfile.id, updated_at: new Date().toISOString()
    }).eq("id", id);
    await loadCitizenOccurrences();
    showToast(`Status atualizado para ${status}.`);
};

window.handleRequestDefenseAccess = async function(e) {
    e.preventDefault();
    const caseType = document.getElementById("def-req-case-type").value;
    const rawRef = document.getElementById("def-req-case-id").value.trim();
    const orderRef = document.getElementById("def-req-order").value.trim();

    let caseId = null;
    let caseTitle = rawRef;

    if (caseType === "dossier") {
        const { data } = await sbClient.from("dossiers").select("id, title").eq("id", rawRef).maybeSingle();
        if (!data) { showToast("Dossiê não encontrado."); return; }
        caseId = data.id; caseTitle = data.title;
    } else {
        const { data } = await sbClient.from("police_occurrences").select("id, title, protocol_number").eq("protocol_number", rawRef).maybeSingle();
        if (!data) { showToast("Procedimento não encontrado."); return; }
        caseId = data.id; caseTitle = `${data.protocol_number} - ${data.title}`;
    }

    const { error } = await sbClient.from("defense_authorizations").insert({
        case_type: caseType, case_id: caseId, case_title: caseTitle,
        lawyer_id: currentUserProfile.id, judicial_order_ref: orderRef, status: "SOLICITADO"
    });
    if (error) { showToast(error.message); return; }
    e.target.reset();
    await loadDefensePortalData();
    showToast("Solicitação enviada para a aba Autorizações Defesa!");
};

window.loadDefenseAuthTab = async function() {
    await refreshProfilesDirectory(false);
    const { data } = await sbClient.from("defense_authorizations").select("*").order("created_at", { ascending: false });
    defenseAuthCache = data || [];
    document.getElementById("leader-defense-requests-list").innerHTML = defenseAuthCache.map(d => {
        const law = allProfilesMap.get(d.lawyer_id);
        return `
            <div class="bg-slate-950 p-3.5 rounded-xl border border-slate-800 text-xs space-y-2">
                <p class="font-bold text-white">Adv. @${escapeHtml(law?.username || "advogado")} • ${escapeHtml(d.case_title)}</p>
                <p class="text-[10px] font-mono-tech text-slate-400">Despacho: ${escapeHtml(d.judicial_order_ref || "-")} • Status: ${escapeHtml(d.status)}</p>
                <div class="flex gap-2">
                    <button type="button" onclick="decideDefenseAuth('${d.id}', 'AUTORIZADO')" class="px-2.5 py-1 rounded bg-emerald-600 text-white text-[10px] font-mono-tech">AUTORIZAR</button>
                    <button type="button" onclick="decideDefenseAuth('${d.id}', 'REVOGADO')" class="px-2.5 py-1 rounded bg-red-700 text-white text-[10px] font-mono-tech">REVOGAR</button>
                </div>
            </div>
        `;
    }).join("") || `<p class="text-xs text-slate-500">Nenhuma solicitação pendente.</p>`;
};

window.decideDefenseAuth = async function(authId, status) {
    const payload = status === "AUTORIZADO"
        ? { status, granted_by: currentUserProfile.id, granted_at: new Date().toISOString() }
        : { status, revoked_by: currentUserProfile.id, revoked_at: new Date().toISOString() };
    await sbClient.from("defense_authorizations").update(payload).eq("id", authId);
    await logLeaderAction(`Alterou autorização judicial #${authId.slice(0, 8)} para ${status}`);
    await loadDefenseAuthTab();
    showToast(`Autorização atualizada: ${status}`);
};

window.loadDefensePortalData = async function() {
    const { data: auths } = await sbClient.from("defense_authorizations").select("*").eq("lawyer_id", currentUserProfile.id);
    const listEl = document.getElementById("defense-cases-list");
    if (!listEl) return;

    listEl.innerHTML = (auths || []).map(a => `
        <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2">
            <div class="flex justify-between text-xs font-mono-tech">
                <span class="text-white font-bold">${escapeHtml(a.case_title)}</span>
                <span class="${a.status === "AUTORIZADO" ? "text-emerald-400" : "text-amber-300"}">${escapeHtml(a.status)}</span>
            </div>
            ${a.status === "AUTORIZADO" ? `
                <form onsubmit="handleSubmitDefensePetition(event, '${a.id}', '${a.case_type}', '${a.case_id}')" class="space-y-2 pt-2 border-t border-slate-800">
                    <input type="text" id="pet-title-${a.id}" required placeholder="Título da Petição / Manifestação"
                        class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white">
                    <textarea id="pet-body-${a.id}" rows="2" required placeholder="Teor da manifestação..."
                        class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"></textarea>
                    <button type="submit" class="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[10px] font-mono-tech uppercase">PROTOCOLAR</button>
                </form>
            ` : `<p class="text-[11px] font-mono-tech text-slate-400">Aguardando autorização.</p>`}
        </div>
    `).join("") || `<p class="text-xs text-slate-500">Nenhum processo habilitado.</p>`;
};

window.handleSubmitDefensePetition = async function(e, authId, caseType, caseId) {
    e.preventDefault();
    const title = document.getElementById(`pet-title-${authId}`).value.trim();
    const content = document.getElementById(`pet-body-${authId}`).value.trim();
    const { error } = await sbClient.from("defense_submissions").insert({
        authorization_id: authId, case_type: caseType, case_id: caseId,
        lawyer_id: currentUserProfile.id, doc_category: "Manifestação da Defesa", title, content
    });
    if (error) { showToast(error.message); return; }
    e.target.reset();
    showToast("Manifestação protocolada!");
};

initStage7Extensions();
