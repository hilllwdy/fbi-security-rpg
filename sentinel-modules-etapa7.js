(() => {
    if (window.__SENTINEL_FULL_WORKSPACES_V4__) return;
    window.__SENTINEL_FULL_WORKSPACES_V4__ = true;

    const EVIDENCE_BUCKET = window.EVIDENCE_BUCKET || "portal-evidence";

    window.activityCategoriesCache = window.activityCategoriesCache || [];
    window.myActivitiesCache = window.myActivitiesCache || [];
    window.commandActivitiesCache = window.commandActivitiesCache || [];
    window.occurrencesCache = window.occurrencesCache || [];

    const ALL_NEW_NAV_IDS = [
        "nav-bo-occurrence",
        "nav-productivity",
        "nav-prosecutor-only",
        "nav-lawyer-only",
        "nav-judge-only"
    ];

    const ALL_NEW_PANEL_IDS = [
        "panel-bo-occurrence",
        "panel-productivity",
        "panel-prosecutor-only",
        "panel-lawyer-only",
        "panel-judge-only"
    ];

    function esc(str) {
        if (typeof window.escapeHtml === "function") return window.escapeHtml(str ?? "");
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function toast(msg) {
        if (typeof window.showToast === "function") {
            window.showToast(msg);
        } else {
            alert(msg);
        }
    }

    function getProfile() {
        return window.currentUserProfile || null;
    }

    function isSuprema() {
        return Boolean(getProfile()?.is_creator);
    }

    function isLeaderOrSuprema() {
        const p = getProfile();
        return Boolean(p && (p.is_creator || p.is_division_director));
    }

    function isAgent() {
        const p = getProfile();
        return Boolean(p && (p.account_type || "agent") === "agent" && !p.banned);
    }

    function canAccessRoleTab(requiredRole) {
        const p = getProfile();
        if (!p) return false;
        if (p.is_creator) return true;
        return (p.account_type || "agent") === requiredRole;
    }

    // ------------------------------------------------------------------------
    // 1. INJEÇÃO DOS BOTÕES DE ABA E DOS PAINÉIS COMPLETOS
    // ------------------------------------------------------------------------
    function findSidebarNav() {
        return (
            document.querySelector("#app-screen aside nav") ||
            document.querySelector("#portal-viewport-shell aside nav") ||
            document.querySelector("aside nav")
        );
    }

    function findAppBodyContainer() {
        return (
            document.querySelector("#app-screen > div.flex-1") ||
            document.getElementById("app-screen") ||
            document.getElementById("portal-viewport-shell")
        );
    }

    function ensureTabsAndPanelsExist() {
        const nav = findSidebarNav();
        const container = findAppBodyContainer();
        if (!nav || !container) return;

        if (!document.getElementById("nav-bo-occurrence")) {
            nav.insertAdjacentHTML("beforeend", `
                <button type="button" id="nav-bo-occurrence"
                    class="w-auto lg:w-full text-left px-3 py-2 rounded-xl text-blue-300 hover:bg-slate-900/70 flex items-center gap-2 transition text-xs font-mono-tech">
                    <span>REGISTRAR B.O.</span>
                </button>
                <button type="button" id="nav-productivity"
                    class="w-auto lg:w-full text-left px-3 py-2 rounded-xl text-amber-300 hover:bg-slate-900/70 flex items-center gap-2 transition text-xs font-mono-tech">
                    <span>PRODUTIVIDADE</span>
                </button>
                <button type="button" id="nav-prosecutor-only"
                    class="w-auto lg:w-full text-left px-3 py-2 rounded-xl text-purple-300 hover:bg-slate-900/70 flex items-center gap-2 transition text-xs font-mono-tech">
                    <span>ÁREA PROMOTOR</span>
                </button>
                <button type="button" id="nav-lawyer-only"
                    class="w-auto lg:w-full text-left px-3 py-2 rounded-xl text-emerald-300 hover:bg-slate-900/70 flex items-center gap-2 transition text-xs font-mono-tech">
                    <span>ÁREA ADVOGADO</span>
                </button>
                <button type="button" id="nav-judge-only"
                    class="w-auto lg:w-full text-left px-3 py-2 rounded-xl text-cyan-300 hover:bg-slate-900/70 flex items-center gap-2 transition text-xs font-mono-tech">
                    <span>ÁREA JUIZ</span>
                </button>
            `);
        }

        if (!document.getElementById("panel-bo-occurrence")) {
            container.insertAdjacentHTML("beforeend", `
                <!-- 1. ABA: REGISTRAR BOLETIM DE OCORRÊNCIA -->
                <section id="panel-bo-occurrence" class="hidden flex-1 w-full p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 text-white">
                    <div class="lg:col-span-5 bg-slate-900/90 border border-slate-700/80 rounded-2xl p-5 space-y-4 h-fit">
                        <h2 class="text-sm font-bold uppercase tracking-wide text-blue-300">Registrar Boletim de Ocorrência</h2>
                        <form onsubmit="submitBoOccurrence(event)" class="space-y-3">
                            <div>
                                <label class="block text-[11px] font-mono-tech text-slate-300 uppercase mb-1">Ocorrência (Obrigatório)</label>
                                <input type="text" id="bo-tipo" required placeholder="Ex: Furto, Ameaça, Estelionato..."
                                    class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                            </div>
                            <div>
                                <label class="block text-[11px] font-mono-tech text-slate-300 uppercase mb-1">Lugar Onde Foi Cometida (Obrigatório)</label>
                                <input type="text" id="bo-local" required placeholder="Rua, bairro, local exato ou referência"
                                    class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                            </div>
                            <div class="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
                                <label class="flex items-center gap-2 text-xs font-mono-tech text-amber-300 cursor-pointer">
                                    <input type="checkbox" id="bo-anonimo" onchange="toggleBoAnonFields()" class="rounded">
                                    <span>Denúncia anônima (+)</span>
                                </label>
                                <div id="bo-identificacao-box" class="space-y-2 pt-1">
                                    <input type="text" id="bo-nome-pessoa" placeholder="Nome da pessoa"
                                        class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white">
                                    <input type="url" id="bo-link-comunidade" placeholder="Link do perfil na comunidade (https://...)"
                                        class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white">
                                </div>
                            </div>
                            <div>
                                <label class="block text-[11px] font-mono-tech text-slate-300 uppercase mb-1">Relato da Ocorrência</label>
                                <textarea id="bo-relato" rows="3" required placeholder="Descreva os detalhes do ocorrido..."
                                    class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></textarea>
                            </div>
                            <button type="submit" class="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs font-mono-tech uppercase">
                                REGISTRAR BOLETIM
                            </button>
                        </form>
                    </div>

                    <div class="lg:col-span-7 bg-slate-900/90 border border-slate-700/80 rounded-2xl p-5 space-y-4">
                        <div class="flex items-center justify-between">
                            <h2 class="text-sm font-bold uppercase tracking-wide text-white">Boletins Registrados (Acesso Apenas aos Agentes)</h2>
                            <button type="button" onclick="loadBoList()" class="px-3 py-1 rounded-lg bg-slate-800 border border-slate-600 text-xs font-mono-tech">ATUALIZAR</button>
                        </div>
                        <div id="bo-lista-agentes" class="space-y-3 max-h-[580px] overflow-y-auto"></div>
                    </div>
                </section>

                <!-- 2. ABA: PRODUTIVIDADE -->
                <section id="panel-productivity" class="hidden flex-1 w-full p-4 sm:p-6 space-y-6 text-white">
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div class="bg-slate-900/90 border border-amber-500/40 rounded-2xl p-4">
                            <span class="text-[10px] font-mono-tech text-amber-300 uppercase">Reputação (REP)</span>
                            <span id="prod-rep-total" class="text-2xl font-bold font-mono-tech block mt-1">0 REP</span>
                        </div>
                        <div class="bg-slate-900/90 border border-slate-700 rounded-2xl p-4">
                            <span class="text-[10px] font-mono-tech text-blue-300 uppercase">Salário-Base</span>
                            <span id="prod-sal-base" class="text-2xl font-bold font-mono-tech block mt-1">R$ 0,00</span>
                        </div>
                        <div class="bg-slate-900/90 border border-slate-700 rounded-2xl p-4">
                            <span class="text-[10px] font-mono-tech text-emerald-300 uppercase">Ganhos Aprovados</span>
                            <span id="prod-sal-bonus" class="text-2xl font-bold font-mono-tech text-emerald-300 block mt-1">+ R$ 0,00</span>
                        </div>
                        <div class="bg-slate-900/90 border border-emerald-500/50 rounded-2xl p-4">
                            <span class="text-[10px] font-mono-tech text-emerald-300 uppercase">Total Calculado</span>
                            <span id="prod-sal-total" class="text-2xl font-bold font-mono-tech block mt-1">R$ 0,00</span>
                        </div>
                    </div>

                    <div class="bg-slate-900/90 border border-slate-700 rounded-2xl p-4 space-y-2">
                        <h3 class="text-xs font-mono-tech text-amber-300 uppercase font-bold">Valor em Tempo Real por Item</h3>
                        <div id="prod-tabela-valores" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs"></div>
                    </div>

                    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        <div class="lg:col-span-5 bg-slate-900/90 border border-slate-700 rounded-2xl p-5 space-y-3 h-fit">
                            <h3 class="text-sm font-bold uppercase">Adicionar Atividade Realizada</h3>
                            <form onsubmit="submitProdActivity(event)" class="space-y-3">
                                <select id="prod-cat" onchange="updateProdItemPreview()" required
                                    class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></select>
                                <div id="prod-item-preview" class="bg-slate-950 border border-blue-500/30 rounded-xl px-3 py-2 text-xs font-mono-tech text-blue-300">
                                    Valor do item: -- REP | +R$ 0,00
                                </div>
                                <input type="text" id="prod-titulo" required placeholder="Título da atividade"
                                    class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                                <textarea id="prod-desc" rows="3" required placeholder="O que foi feito..."
                                    class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></textarea>
                                <input type="file" id="prod-prova" required accept="image/png,image/jpeg"
                                    class="w-full text-xs text-slate-300 bg-slate-950 border border-slate-700 rounded-xl p-1.5">
                                <button type="submit" id="btn-prod-enviar" class="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs font-mono-tech uppercase">
                                    ENVIAR PARA PRODUTIVIDADE
                                </button>
                            </form>
                        </div>

                        <div class="lg:col-span-7 bg-slate-900/90 border border-slate-700 rounded-2xl p-5 space-y-3">
                            <h3 class="text-sm font-bold uppercase">Meus Registros de Produtividade</h3>
                            <div id="prod-minhas-atividades" class="space-y-2.5 max-h-[500px] overflow-y-auto"></div>
                        </div>
                    </div>

                    <div id="prod-comando-area" class="hidden grid-cols-1 lg:grid-cols-12 gap-6">
                        <div class="lg:col-span-7 bg-slate-900/90 border border-amber-500/40 rounded-2xl p-5 space-y-3">
                            <h3 class="text-sm font-bold uppercase text-amber-300">Conferência do Comando (Marcar Como Visto & Calcular Ganho)</h3>
                            <div id="prod-fila-comando" class="space-y-3 max-h-[500px] overflow-y-auto"></div>
                        </div>
                        <div class="lg:col-span-5 bg-slate-900/90 border border-emerald-500/30 rounded-2xl p-5 space-y-3 h-fit">
                            <h3 class="text-xs font-mono-tech uppercase font-bold text-emerald-300">Alterar Valores e REP (Admin Suprema & Líderes)</h3>
                            <div id="prod-regras-comando" class="space-y-2"></div>
                        </div>
                    </div>
                </section>

                <!-- 3. ABA EXCLUSIVA: PROMOTORES -->
                <section id="panel-prosecutor-only" class="hidden flex-1 w-full p-4 sm:p-6 space-y-4 text-white">
                    <div class="bg-slate-900/90 border border-purple-500/40 rounded-2xl p-5 space-y-4">
                        <div class="flex items-center justify-between">
                            <div>
                                <h2 class="text-base font-bold uppercase text-purple-300">Acesso Exclusivo • Promotores (Ministério Público)</h2>
                                <p class="text-xs font-mono-tech text-slate-400">Análise ministerial, denúncias e manifestações do MP.</p>
                            </div>
                            <button type="button" onclick="loadProsecutorPanel()" class="px-3 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-600 text-xs font-mono-tech">ATUALIZAR</button>
                        </div>
                        <div id="prosecutor-lista-autos" class="space-y-3"></div>
                    </div>
                </section>

                <!-- 4. ABA EXCLUSIVA: ADVOGADOS -->
                <section id="panel-lawyer-only" class="hidden flex-1 w-full p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 text-white">
                    <div class="lg:col-span-5 bg-slate-900/90 border border-emerald-500/40 rounded-2xl p-5 space-y-4 h-fit">
                        <h2 class="text-sm font-bold uppercase text-emerald-300">Acesso Exclusivo • Advogados (Defesa)</h2>
                        <form onsubmit="submitLawyerRequest(event)" class="space-y-3">
                            <input type="text" id="adv-processo-ref" required placeholder="Número ou identificação do processo/inquérito"
                                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                            <input type="text" id="adv-procuracao-ref" required placeholder="Referência da procuração ou pedido de vista"
                                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                            <textarea id="adv-manifestacao" rows="3" required placeholder="Manifestação ou petição da defesa..."
                                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></textarea>
                            <button type="submit" class="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs font-mono-tech uppercase">
                                REGISTRAR SOLICITAÇÃO DE DEFESA
                            </button>
                        </form>
                    </div>
                    <div class="lg:col-span-7 bg-slate-900/90 border border-slate-700 rounded-2xl p-5 space-y-3">
                        <h2 class="text-sm font-bold uppercase text-white">Meus Processos e Petições (Advogado)</h2>
                        <div id="lawyer-lista-processos" class="space-y-3"></div>
                    </div>
                </section>

                <!-- 5. ABA EXCLUSIVA: JUÍZES -->
                <section id="panel-judge-only" class="hidden flex-1 w-full p-4 sm:p-6 space-y-4 text-white">
                    <div class="bg-slate-900/90 border border-cyan-500/40 rounded-2xl p-5 space-y-4">
                        <div class="flex items-center justify-between">
                            <div>
                                <h2 class="text-base font-bold uppercase text-cyan-300">Acesso Exclusivo • Juízes (Judiciário)</h2>
                                <p class="text-xs font-mono-tech text-slate-400">Despachos, decisões judiciais e deliberação de pedidos.</p>
                            </div>
                            <button type="button" onclick="loadJudgePanel()" class="px-3 py-1.5 rounded-xl bg-cyan-700 hover:bg-cyan-600 text-xs font-mono-tech">ATUALIZAR</button>
                        </div>
                        <div id="judge-lista-autos" class="space-y-3"></div>
                    </div>
                </section>
            `);
        }

        applyRoleRestrictionsToNewTabs();
        bindNewTabClicks();
    }

    function applyRoleRestrictionsToNewTabs() {
        const p = getProfile();
        if (!p) return;

        // Boletins: apenas agentes podem acessar a aba e ver os boletins
        const boBtn = document.getElementById("nav-bo-occurrence");
        if (boBtn) boBtn.classList.toggle("hidden", !isAgent());

        // Produtividade: apenas agentes
        const prodBtn = document.getElementById("nav-productivity");
        if (prodBtn) prodBtn.classList.toggle("hidden", !isAgent());

        // Abas exclusivas por área
        const prosBtn = document.getElementById("nav-prosecutor-only");
        const lawBtn = document.getElementById("nav-lawyer-only");
        const judBtn = document.getElementById("nav-judge-only");

        if (prosBtn) prosBtn.classList.toggle("hidden", !canAccessRoleTab("prosecutor"));
        if (lawBtn) lawBtn.classList.toggle("hidden", !canAccessRoleTab("lawyer"));
        if (judBtn) judBtn.classList.toggle("hidden", !canAccessRoleTab("judge"));
    }

    function hideAllNewPanels() {
        ALL_NEW_PANEL_IDS.forEach(id => {
            document.getElementById(id)?.classList.add("hidden");
        });
    }

    function bindNewTabClicks() {
        const handlers = {
            "nav-bo-occurrence": { panel: "panel-bo-occurrence", role: null, agentOnly: true, load: () => window.loadBoList?.() },
            "nav-productivity": { panel: "panel-productivity", role: null, agentOnly: true, load: () => window.loadProdArea?.() },
            "nav-prosecutor-only": { panel: "panel-prosecutor-only", role: "prosecutor", agentOnly: false, load: () => window.loadProsecutorPanel?.() },
            "nav-lawyer-only": { panel: "panel-lawyer-only", role: "lawyer", agentOnly: false, load: () => window.loadLawyerPanel?.() },
            "nav-judge-only": { panel: "panel-judge-only", role: "judge", agentOnly: false, load: () => window.loadJudgePanel?.() }
        };

        Object.entries(handlers).forEach(([btnId, cfg]) => {
            const btn = document.getElementById(btnId);
            if (!btn || btn.dataset.bound) return;
            btn.dataset.bound = "true";

            btn.addEventListener("click", async (ev) => {
                ev.preventDefault();
                ev.stopPropagation();

                if (cfg.agentOnly && !isAgent()) {
                    toast("Acesso permitido apenas para agentes.");
                    return;
                }
                if (cfg.role && !canAccessRoleTab(cfg.role)) {
                    toast("Esta aba é restrita a este perfil.");
                    return;
                }

                // Esconde os painéis nativos visíveis dentro de #app-screen
                const appScreen = document.getElementById("app-screen");
                if (appScreen) {
                    appScreen.querySelectorAll("main, section[id^='tab-'], section[id^='workspace-'], div[id^='tab-']").forEach(el => {
                        if (!ALL_NEW_PANEL_IDS.includes(el.id)) {
                            el.classList.add("hidden");
                        }
                    });
                }

                hideAllNewPanels();
                document.getElementById(cfg.panel)?.classList.remove("hidden");
                await cfg.load();
                if (window.lucide) window.lucide.createIcons();
            });
        });

        // Quando clicar em qualquer outra aba nativa do menu, esconde os painéis novos
        const nav = findSidebarNav();
        if (nav && !nav.dataset.newHideBound) {
            nav.dataset.newHideBound = "true";
            nav.addEventListener("click", (ev) => {
                const clicked = ev.target.closest("button");
                if (!clicked) return;
                if (!ALL_NEW_NAV_IDS.includes(clicked.id)) {
                    hideAllNewPanels();
                }
            }, true);
        }
    }

    // ------------------------------------------------------------------------
    // 2. BOLETIM DE OCORRÊNCIA
    // ------------------------------------------------------------------------
    window.toggleBoAnonFields = function() {
        const isAnon = Boolean(document.getElementById("bo-anonimo")?.checked);
        document.getElementById("bo-identificacao-box")?.classList.toggle("hidden", isAnon);
    };

    window.submitBoOccurrence = async function(e) {
        e.preventDefault();
        const { data: authData } = await window.sbClient.auth.getUser();
        const uid = authData?.user?.id || getProfile()?.id;
        if (!uid) {
            toast("Faça login para registrar o boletim.");
            return;
        }

        const ocorrencia = (document.getElementById("bo-tipo")?.value || "").trim();
        const lugar = (document.getElementById("bo-local")?.value || "").trim();
        const relato = (document.getElementById("bo-relato")?.value || "").trim();
        const anonimo = Boolean(document.getElementById("bo-anonimo")?.checked);
        const nomePessoa = anonimo ? null : ((document.getElementById("bo-nome-pessoa")?.value || "").trim() || getProfile()?.name || getProfile()?.username || "Não informado");
        const linkComunidade = anonimo ? null : ((document.getElementById("bo-link-comunidade")?.value || "").trim() || null);

        if (!ocorrencia || !lugar) {
            toast("Ocorrência e lugar onde foi cometida são obrigatórios.");
            return;
        }

        const protocolo = `BO-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

        const { error } = await window.sbClient.from("citizen_occurrences").insert({
            protocol_number: protocolo,
            citizen_id: uid,
            reporter_id: uid,
            reporter_profile_type: getProfile()?.account_type || "citizen",
            is_anonymous: anonimo,
            reporter_name: nomePessoa,
            community_profile_url: linkComunidade,
            incident_type: ocorrencia,
            incident_location: lugar,
            narrative: relato,
            status: "AGUARDANDO AGENTES"
        });

        if (error) {
            toast(`Erro ao registrar B.O.: ${error.message}`); return; }  e.target.reset(); window.toggleBoAnonFields(); await window.loadBoList(); toast(`Boletim ${protocol} registrado!`);
    };

    window.loadBoList = async function() {
        const box = document.getElementById("bo-lista-agentes");
        if (!box) return;

        if (!isAgent()) {
            box.innerHTML = `<div class="bg-slate-950 border border-amber-500/30 rounded-xl p-4 text-xs font-mono-tech text-amber-200">Boletim registrado. Apenas agentes podem consultar os boletins.</div>`;
            return;
        }

        const { data, error } = await window.sbClient
            .from("citizen_occurrences")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            box.innerHTML = `<p class="text-xs text-red-400">Erro: ${esc(error.message)}</p>`;
            return;
        }

        window.occurrencesCache = data || [];
        box.innerHTML = window.occurrencesCache.length
            ? window.occurrencesCache.map(o => {
                const badge = o.is_anonymous
                    ? `<span class="px-2 py-0.5 rounded bg-amber-950 text-amber-300 font-mono-tech text-[10px] font-bold">+ DENÚNCIA ANÔNIMA</span>`
                    : `<span class="text-xs font-bold text-emerald-300">${esc(o.reporter_name || "Pessoa não informada")}</span>`;

                const link = (!o.is_anonymous && o.community_profile_url)
                    ? `<a href="${esc(o.community_profile_url)}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-mono-tech text-blue-400 underline block">Perfil na comunidade: ${esc(o.community_profile_url)}</a>`
                    : "";

                return `
                    <div class="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-1.5">
                        <div class="flex items-center justify-between text-xs font-mono-tech">
                            <span class="text-amber-300 font-bold">${esc(o.protocol_number)} • ${esc(o.status)}</span>${badge}
                        </div>
                        <p class="text-sm font-bold text-white">Ocorrência: ${esc(o.incident_type)}</p>
                        <p class="text-xs font-mono-tech text-slate-300">Lugar: ${esc(o.incident_location)}</p>${link}
                        <p class="text-xs text-slate-300">${esc(o.narrative)}</p>
                    </div>
                `;
            }).join("")
            : `<p class="text-xs font-mono-tech text-slate-500">Nenhum boletim registrado.</p>`;
    };

    // ------------------------------------------------------------------------
    // 3. PRODUTIVIDADE (REP & SALÁRIO)
    // ------------------------------------------------------------------------
    window.updateProdItemPreview = function() {
        const id = document.getElementById("prod-cat")?.value;
        const cat = window.activityCategoriesCache.find(c => c.id === id);
        const el = document.getElementById("prod-item-preview");
        if (!el) return;
        el.textContent = cat
            ? `${cat.label}: ${cat.rep_points} REP \vert{} +R$ ${Number(cat.salary_bonus).toFixed(2)}` : "Valor do item: -- REP \vert{} +R$ 0,00"; };  window.submitProdActivity = async function(e) { e.preventDefault(); const btn = document.getElementById("btn-prod-enviar"); const file = document.getElementById("prod-prova")?.files?.[0]; if (!file \vert{}\vert{} !["image/png", "image/jpeg"].includes(file.type)) { toast("Envie comprovante em PNG ou JPG."); return; } btn.disabled = true; try { let ocrText = "Anexo enviado."; if (typeof window.Tesseract !== "undefined") { try { const res = await window.Tesseract.recognize(file, "por+eng"); ocrText = (res?.data?.text \vert{}\vert{} "").trim().replace(/\s+/g, " ").slice(0, 500) \vert{}\vert{} ocrText; } catch (_) {} } const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_"); const path = `activities/${getProfile().id}/${Date.now()}_${safe}`;
            const { error: upErr } = await window.sbClient.storage.from(EVIDENCE_BUCKET).upload(path, file);
            if (upErr) { toast(upErr.message); return; }

            const { error } = await window.sbClient.from("agent_activities").insert({
                agent_id: getProfile().id,
                category_id: document.getElementById("prod-cat").value,
                title: document.getElementById("prod-titulo").value.trim(),
                description: document.getElementById("prod-desc").value.trim(),
                evidence_path: path,
                evidence_name: file.name,
                evidence_mime: file.type,
                ocr_extracted_text: ocrText,
                status: "PENDENTE"
            });
            if (error) { toast(error.message); return; }
            e.target.reset();
            await window.loadProdArea();
            toast("Atividade registrada na Produtividade!");
        } finally {
            btn.disabled = false;
        }
    };

    window.loadProdArea = async function() {
        const p = getProfile();
        if (!p?.id) return;

        const canCmd = isLeaderOrSuprema();
        const cmdBox = document.getElementById("prod-comando-area");
        if (cmdBox) {
            cmdBox.classList.toggle("hidden", !canCmd);
            cmdBox.classList.toggle("grid", canCmd);
        }

        const [catsRes, mineRes, profRes] = await Promise.all([
            window.sbClient.from("activity_categories_config").select("*").eq("active", true).order("rep_points", { ascending: true }),
            window.sbClient.from("agent_activities").select("*, activity_categories_config(label, rep_points, salary_bonus)").eq("agent_id", p.id).order("created_at", { ascending: false }),
            window.sbClient.from("profiles").select("total_rep, base_salary").eq("id", p.id).single()
        ]);

        window.activityCategoriesCache = catsRes.data || [];
        window.myActivitiesCache = mineRes.data || [];

        const tabEl = document.getElementById("prod-tabela-valores");
        if (tabEl) {
            tabEl.innerHTML = window.activityCategoriesCache.map(c => `
                <div class="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                    <p class="font-bold text-white truncate">${esc(c.label)}</p>
                    <p class="font-mono-tech text-[11px] text-amber-300">${c.rep_points} REP • +R$ ${Number(c.salary_bonus).toFixed(2)}</p>
                </div>
            `).join("");
        }

        const sel = document.getElementById("prod-cat");
        if (sel) {
            sel.innerHTML = window.activityCategoriesCache.map(c =>
                `<option value="${c.id}">${esc(c.label)} (${c.rep_points} REP / +R$ ${Number(c.salary_bonus).toFixed(2)})</option>` ).join(""); window.updateProdItemPreview(); }  const base = Number(profRes.data?.base_salary \vert{}\vert{} 0); const rep = Number(profRes.data?.total_rep \vert{}\vert{} 0); const bonus = window.myActivitiesCache .filter(a => a.status === "VISTO_APROVADO") .reduce((s, a) => s + Number(a.bonus_awarded \vert{}\vert{} 0), 0);  document.getElementById("prod-rep-total").textContent = `${rep} REP`;
        document.getElementById("prod-sal-base").textContent = `R$ ${base.toFixed(2)}`;
        document.getElementById("prod-sal-bonus").textContent = `+ R$ ${bonus.toFixed(2)}`;
        document.getElementById("prod-sal-total").textContent = `R$ ${(base + bonus).toFixed(2)}`;

        document.getElementById("prod-minhas-atividades").innerHTML = window.myActivitiesCache.length
            ? window.myActivitiesCache.map(a => `
                <div class="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1">
                    <div class="flex justify-between text-xs">
                        <span class="font-bold text-white">${esc(a.title)}</span>
                        <span class="font-mono-tech ${a.status === "VISTO_APROVADO" ? "text-emerald-400" : "text-amber-300"}">${esc(a.status)}</span>
                    </div>
                    <p class="text-[11px] font-mono-tech text-blue-300">${esc(a.activity_categories_config?.label \vert{}\vert{} "")} • +${a.rep_awarded} REP | +R$ ${Number(a.bonus_awarded).toFixed(2)}</p>
                    <p class="text-xs text-slate-300">${esc(a.description)}</p>
                </div>
            `).join("")
            : `<p class="text-xs text-slate-500">Nenhuma atividade registrada.</p>`;

        if (canCmd) {
            if (typeof window.refreshProfilesDirectory === "function") await window.refreshProfilesDirectory(false);
            const { data: allActs } = await window.sbClient
                .from("agent_activities")
                .select("*, activity_categories_config(label)")
                .order("created_at", { ascending: false });
            window.commandActivitiesCache = allActs || [];

            document.getElementById("prod-fila-comando").innerHTML = window.commandActivitiesCache.map(a => {
                const author = window.allProfilesMap ? window.allProfilesMap.get(a.agent_id) : null;
                const isSelf = a.agent_id === p.id;
                return `
                    <div class="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
                        <div class="flex justify-between text-xs">
                            <span class="font-bold text-white">@${esc(author?.username \vert{}\vert{} "membro")} • ${esc(a.title)}</span>
                            <span class="font-mono-tech text-amber-300">${esc(a.status)}</span>
                        </div>
                        <p class="text-xs text-slate-300">${esc(a.description)}</p>
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <button type="button" onclick="downloadStorageFile('${EVIDENCE_BUCKET}', '${esc(a.evidence_path)}', '${esc(a.evidence_name)}')"
                                class="px-2.5 py-1 rounded bg-slate-800 text-blue-300 text-[10px] font-mono-tech">PROVA</button>
                            ${a.status === "PENDENTE" && !isSelf ? `
                                <div class="flex gap-2">
                                    <button type="button" onclick="reviewProdActivity('${a.id}', 'VISTO_APROVADO')"
                                        class="px-2.5 py-1 rounded bg-emerald-600 text-white text-[10px] font-mono-tech">MARCAR COMO VISTO</button>
                                    <button type="button" onclick="reviewProdActivity('${a.id}', 'RECUSADA')"
                                        class="px-2.5 py-1 rounded bg-red-700 text-white text-[10px] font-mono-tech">RECUSAR</button>
                                </div>
                            ` : ""}
                        </div>
                    </div>
                `;
            }).join("");

            document.getElementById("prod-regras-comando").innerHTML = window.activityCategoriesCache.map(c => `
                <div class="flex items-center gap-2 bg-slate-950 p-2 rounded-lg border border-slate-800 text-xs">
                    <span class="flex-1 text-white truncate">${esc(c.label)}</span>
                    <input type="number" id="c-rep-${c.id}" value="${c.rep_points}" class="w-16 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-amber-300 font-mono-tech">
                    <input type="number" step="0.01" id="c-sal-${c.id}" value="${c.salary_bonus}" class="w-20 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-emerald-300 font-mono-tech">
                    <button type="button" onclick="saveProdRule('${c.id}')" class="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-mono-tech">SALVAR</button>
                </div>
            `).join("");
        }
    };

    window.reviewProdActivity = async function(id, status) {
        if (!isLeaderOrSuprema()) { toast("Apenas Admin Suprema e Líderes."); return; }
        const { error } = await window.sbClient.from("agent_activities").update({
            status, reviewed_by: getProfile().id, reviewed_at: new Date().toISOString()
        }).eq("id", id);
        if (error) { toast(error.message); return; }
        await window.loadProdArea();
        toast("Atividade atualizada e ganho calculado!");
    };

    window.saveProdRule = async function(catId) {
        if (!isLeaderOrSuprema()) { toast("Apenas Admin Suprema e Líderes."); return; }
        const rep = parseInt(document.getElementById(`c-rep-${catId}`).value, 10) \vert{}\vert{} 0; const sal = parseFloat(document.getElementById(`c-sal-${catId}`).value) || 0;
        const { error } = await window.sbClient.from("activity_categories_config").update({
            rep_points: rep, salary_bonus: sal, updated_by: getProfile().id, updated_at: new Date().toISOString()
        }).eq("id", catId);
        if (error) { toast(error.message); return; }
        await window.loadProdArea();
        toast("Valores de REP e ganho salvos!");
    };

    // ------------------------------------------------------------------------
    // 4. ABAS EXCLUSIVAS: PROMOTOR, ADVOGADO E JUIZ
    // ------------------------------------------------------------------------
    window.loadProsecutorPanel = async function() {
        const el = document.getElementById("prosecutor-lista-autos");
        if (!el) return;
        const { data } = await window.sbClient.from("citizen_occurrences").select("*").order("created_at", { ascending: false });
        el.innerHTML = (data || []).length
            ? data.map(o => `
                <div class="bg-slate-950 border border-purple-500/20 rounded-xl p-3.5 space-y-1 text-xs">
                    <div class="flex justify-between font-mono-tech">
                        <span class="text-purple-300 font-bold">${esc(o.protocol_number)}</span>
                        <span class="text-slate-400">${esc(o.status)}</span>
                    </div>
                    <p class="font-bold text-white">${esc(o.incident_type)} •${esc(o.incident_location)}</p>
                    <p class="text-slate-300">${esc(o.narrative)}</p>
                </div>
            `).join("")
            : `<p class="text-xs font-mono-tech text-slate-500">Nenhum procedimento disponível para análise ministerial.</p>`;
    };

    window.submitLawyerRequest = async function(e) {
        e.preventDefault();
        const ref = (document.getElementById("adv-processo-ref")?.value || "").trim();
        const proc = (document.getElementById("adv-procuracao-ref")?.value || "").trim();
        const man = (document.getElementById("adv-manifestacao")?.value || "").trim();
        const { error } = await window.sbClient.from("defense_authorizations").insert({
            case_type: "processo",
            case_id: ref,
            case_title: `${ref} —${man.slice(0, 60)}`,
            lawyer_id: getProfile().id,
            judicial_order_ref: proc,
            status: "SOLICITADO"
        });
        if (error) { toast(error.message); return; }
        e.target.reset();
        await window.loadLawyerPanel();
        toast("Solicitação da defesa registrada!");
    };

    window.loadLawyerPanel = async function() {
        const el = document.getElementById("lawyer-lista-processos");
        if (!el) return;
        const { data } = await window.sbClient.from("defense_authorizations").select("*").eq("lawyer_id", getProfile().id).order("created_at", { ascending: false });
        el.innerHTML = (data || []).length
            ? data.map(d => `
                <div class="bg-slate-950 border border-emerald-500/20 rounded-xl p-3.5 space-y-1 text-xs">
                    <div class="flex justify-between font-mono-tech">
                        <span class="text-emerald-300 font-bold">${esc(d.case_title)}</span>
                        <span class="text-amber-300">${esc(d.status)}</span>
                    </div>
                    <p class="text-[11px] font-mono-tech text-slate-400">Ref: ${esc(d.judicial_order_ref || "-")}</p>
                </div>
            `).join("")
            : `<p class="text-xs font-mono-tech text-slate-500">Nenhum processo registrado pela defesa.</p>`;
    };

    window.loadJudgePanel = async function() {
        const el = document.getElementById("judge-lista-autos");
        if (!el) return;
        const { data } = await window.sbClient.from("defense_authorizations").select("*").order("created_at", { ascending: false });
        el.innerHTML = (data || []).length
            ? data.map(d => `
                <div class="bg-slate-950 border border-cyan-500/20 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                        <p class="font-bold text-white">${esc(d.case_title)}</p>
                        <p class="text-[11px] font-mono-tech text-slate-400">Ref: ${esc(d.judicial_order_ref \vert{}\vert{} "-")} • Status: ${esc(d.status)}</p>
                    </div>
                    <div class="flex gap-2">
                        <button type="button" onclick="judgeSetDecision('${d.id}', 'DEFERIDO')" class="px-2.5 py-1 rounded bg-emerald-600 text-white text-[10px] font-mono-tech">DEFERIR</button>
                        <button


