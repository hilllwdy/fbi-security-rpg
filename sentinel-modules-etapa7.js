(() => {
    if (window.__SENTINEL_STAGE7_LOADED__) return;
    window.__SENTINEL_STAGE7_LOADED__ = true;

    const EVIDENCE_BUCKET = window.EVIDENCE_BUCKET || "portal-evidence";
    const PENDING_PROFILE_STORAGE_KEY = "sentinel_selected_account_type";

    window.activityCategoriesCache = window.activityCategoriesCache || [];
    window.myActivitiesCache = window.myActivitiesCache || [];
    window.commandActivitiesCache = window.commandActivitiesCache || [];
    window.occurrencesCache = window.occurrencesCache || [];

    const RECOVERY_QUESTIONS = {
        agent: [
            "Qual foi o codinome ou unidade inicial do seu ingresso na corporação?",
            "Qual é a palavra-chave operacional secreta do seu turno?",
            "Em qual setor ou base você realizou seu primeiro treinamento?"
        ],
        citizen: [
            "Qual é o nome do bairro ou rua onde você cresceu?",
            "Qual foi o primeiro animal de estimação ou apelido de infância?",
            "Qual é a sua comida ou memória de família favorita?"
        ],
        lawyer: [
            "Qual foi a primeira área do direito em que você atuou na advocacia?",
            "Qual é o nome do seu primeiro escritório ou colega de banca?",
            "Qual caso ou tema jurídico marcou o início da sua atuação?"
        ],
        judge: [
            "Qual foi a primeira vara ou tribunal de atuação na magistratura?",
            "Qual é a frase ou referência institucional da sua comarca?",
            "Qual livro jurídico ou doutrina você mais consulta?"
        ]
    };

    const PROFILE_META = {
        agent: { label: "Agente", badge: "Área de Agentes" },
        citizen: { label: "Cidadão", badge: "Portal do Cidadão" },
        lawyer: { label: "Advogado", badge: "Portal da Defesa (Advogados)" },
        judge: { label: "Juiz", badge: "Portal do Judiciário (Juízes)" }
    };

    function isCommandAuthority() {
        const p = window.currentUserProfile;
        return Boolean(p && (p.is_creator || p.is_division_director));
    }

    function isAgentAccount() {
        const p = window.currentUserProfile;
        return Boolean(p && (p.account_type || "agent") === "agent" && !p.banned);
    }

    // ------------------------------------------------------------------------
    // 1. ABAS SEPARADAS DE LOGIN E CADASTRO: AGENTE, CIDADÃO, ADVOGADO E JUIZ
    // ------------------------------------------------------------------------
    function createSeparateAuthTabs() {
        const loginForm = document.getElementById("form-login");
        const regForm = document.getElementById("form-register");

        if (loginForm && !document.getElementById("separate-login-tabs")) {
            const loginTabs = document.createElement("div");
            loginTabs.id = "separate-login-tabs";
            loginTabs.className = "bg-slate-950/90 border border-slate-800 rounded-xl p-2.5 mb-3 space-y-2";
            loginTabs.innerHTML = `
                <div class="flex items-center justify-between">
                    <span class="text-[10px] font-mono-tech text-slate-400 uppercase font-bold">Aba de Login por Área</span>
                    <button type="button" onclick="openProfileRecoveryModal()" class="text-[10px] font-mono-tech text-amber-300 underline">
                        Recuperar conta
                    </button>
                </div>
                <div class="grid grid-cols-2 gap-1.5 text-[11px] font-mono-tech">
                    <button type="button" data-auth-mode="login" data-role="agent" onclick="selectSeparateAuthRole('agent', this)"
                        class="sep-auth-btn px-2.5 py-2 rounded-lg bg-blue-600 text-white font-bold">Login • Agente</button>
                    <button type="button" data-auth-mode="login" data-role="citizen" onclick="selectSeparateAuthRole('citizen', this)"
                        class="sep-auth-btn px-2.5 py-2 rounded-lg bg-slate-900 text-slate-300 border border-slate-700">Login • Cidadão</button>
                    <button type="button" data-auth-mode="login" data-role="lawyer" onclick="selectSeparateAuthRole('lawyer', this)"
                        class="sep-auth-btn px-2.5 py-2 rounded-lg bg-slate-900 text-slate-300 border border-slate-700">Login • Advogado</button>
                    <button type="button" data-auth-mode="login" data-role="judge" onclick="selectSeparateAuthRole('judge', this)"
                        class="sep-auth-btn px-2.5 py-2 rounded-lg bg-slate-900 text-slate-300 border border-slate-700">Login • Juiz</button>
                </div>
                <p id="active-login-area-label" class="text-[11px] font-mono-tech text-blue-300">
                    Aba ativa: Login • Agente (Área de Agentes)
                </p>
            `;
            loginForm.parentNode.insertBefore(loginTabs, loginForm);
        }

        if (regForm && !document.getElementById("separate-register-tabs")) {
            const regTabs = document.createElement("div");
            regTabs.id = "separate-register-tabs";
            regTabs.className = "bg-slate-950/90 border border-blue-500/40 rounded-xl p-3 mb-3 space-y-2.5";
            regTabs.innerHTML = `
                <span class="block text-[10px] font-mono-tech text-blue-300 uppercase font-bold">
                    Aba de Cadastro por Área (Sem exigência de documento)
                </span>
                <div class="grid grid-cols-2 gap-1.5 text-[11px] font-mono-tech">
                    <button type="button" data-auth-mode="register" data-role="agent" onclick="selectSeparateAuthRole('agent', this)"
                        class="sep-reg-btn px-2.5 py-2 rounded-lg bg-blue-600 text-white font-bold">Cadastro • Agente</button>
                    <button type="button" data-auth-mode="register" data-role="citizen" onclick="selectSeparateAuthRole('citizen', this)"
                        class="sep-reg-btn px-2.5 py-2 rounded-lg bg-slate-900 text-slate-300 border border-slate-700">Cadastro • Cidadão</button>
                    <button type="button" data-auth-mode="register" data-role="lawyer" onclick="selectSeparateAuthRole('lawyer', this)"
                        class="sep-reg-btn px-2.5 py-2 rounded-lg bg-slate-900 text-slate-300 border border-slate-700">Cadastro • Advogado</button>
                    <button type="button" data-auth-mode="register" data-role="judge" onclick="selectSeparateAuthRole('judge', this)"
                        class="sep-reg-btn px-2.5 py-2 rounded-lg bg-slate-900 text-slate-300 border border-slate-700">Cadastro • Juiz</button>
                </div>
                <p id="active-register-area-label" class="text-[11px] font-mono-tech text-emerald-300">
                    Aba ativa: Cadastro • Agente (Área de Agentes)
                </p>
                <input type="hidden" id="chosen-account-role" value="agent">
                <div class="space-y-1.5 pt-1 border-t border-slate-800">
                    <label class="block text-[10px] font-mono-tech text-amber-300 uppercase">Pergunta de Recuperação da Área</label>
                    <select id="sep-recovery-question" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"></select>
                    <input type="text" id="sep-recovery-answer" placeholder="Resposta de recuperação"
                        class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white">
                </div>
            `;
            regForm.insertBefore(regTabs, regForm.firstChild);
            selectSeparateAuthRole("agent");
        }

        // Garante que o envio do formulário de cadastro persista o perfil escolhido
        if (regForm && !regForm.dataset.roleBound) {
            regForm.dataset.roleBound = "true";
            regForm.addEventListener("submit", () => {
                const role = document.getElementById("chosen-account-role")?.value || "agent";
                localStorage.setItem(PENDING_PROFILE_STORAGE_KEY, role);
            }, true);
        }

        if (loginForm && !loginForm.dataset.roleBound) {
            loginForm.dataset.roleBound = "true";
            loginForm.addEventListener("submit", () => {
                const role = document.getElementById("chosen-account-role")?.value || "agent";
                localStorage.setItem(PENDING_PROFILE_STORAGE_KEY, role);
            }, true);
        }

        if (!document.getElementById("sep-recovery-modal")) {
            document.body.insertAdjacentHTML("beforeend", `
                <div id="sep-recovery-modal" class="hidden fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
                    <div class="glass-panel max-w-md w-full rounded-2xl p-5 border border-slate-700 space-y-3">
                        <div class="flex items-center justify-between">
                            <h3 id="sep-rec-title" class="text-sm font-bold text-amber-300 uppercase font-mono-tech">Recuperação de Conta</h3>
                            <button type="button" onclick="closeProfileRecoveryModal()" class="text-xs text-slate-400 hover:text-white">✕</button>
                        </div>
                        <select id="sep-rec-role" onchange="refreshRecoveryModalQuestions()"
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono-tech">
                            <option value="agent">Agente</option>
                            <option value="citizen">Cidadão</option>
                            <option value="lawyer">Advogado</option>
                            <option value="judge">Juiz</option>
                        </select>
                        <input type="text" id="sep-rec-username" placeholder="Usuário (@username)"
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                        <select id="sep-rec-q" class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></select>
                        <input type="text" id="sep-rec-a" placeholder="Resposta de recuperação"
                            class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                        <button type="button" onclick="checkProfileRecovery()" class="w-full accent-btn text-white py-2 rounded-xl text-xs font-mono-tech uppercase">
                            VERIFICAR RECUPERAÇÃO
                        </button>
                        <p id="sep-rec-status" class="text-xs font-mono-tech text-emerald-300"></p>
                    </div>
                </div>
            `);
            refreshRecoveryModalQuestions();
        }
    }

    window.selectSeparateAuthRole = function(role) {
        const validRole = PROFILE_META[role] ? role : "agent";
        localStorage.setItem(PENDING_PROFILE_STORAGE_KEY, validRole);

        const hidden = document.getElementById("chosen-account-role");
        if (hidden) hidden.value = validRole;

        const meta = PROFILE_META[validRole];
        const loginLbl = document.getElementById("active-login-area-label");
        const regLbl = document.getElementById("active-register-area-label");
        if (loginLbl) loginLbl.textContent = `Aba ativa: Login • ${meta.label} (${meta.badge})`;
        if (regLbl) regLbl.textContent = `Aba ativa: Cadastro • ${meta.label} (${meta.badge})`;

        document.querySelectorAll(".sep-auth-btn, .sep-reg-btn").forEach(btn => {
            const isSelected = btn.getAttribute("data-role") === validRole;
            btn.className = btn.className.replace(/bg-blue-600 text-white font-bold|bg-slate-900 text-slate-300 border border-slate-700/g, "").trim();
            btn.classList.add(
                ...(isSelected
                    ? ["bg-blue-600", "text-white", "font-bold"]
                    : ["bg-slate-900", "text-slate-300", "border", "border-slate-700"])
            );
        });

        const qSel = document.getElementById("sep-recovery-question");
        if (qSel) {
            const qs = RECOVERY_QUESTIONS[validRole] || RECOVERY_QUESTIONS.agent;
            qSel.innerHTML = qs.map(q => `<option value="${escapeHtml(q)}">${escapeHtml(q)}</option>`).join("");
        }
    };

    window.openProfileRecoveryModal = function() {
        const currentRole = document.getElementById("chosen-account-role")?.value || localStorage.getItem(PENDING_PROFILE_STORAGE_KEY) || "agent";
        const sel = document.getElementById("sep-rec-role");
        if (sel) sel.value = currentRole;
        refreshRecoveryModalQuestions();
        document.getElementById("sep-recovery-modal")?.classList.remove("hidden");
    };

    window.closeProfileRecoveryModal = function() {
        document.getElementById("sep-recovery-modal")?.classList.add("hidden");
    };

    window.refreshRecoveryModalQuestions = function() {
        const role = document.getElementById("sep-rec-role")?.value || "agent";
        const qSel = document.getElementById("sep-rec-q");
        const title = document.getElementById("sep-rec-title");
        if (title) title.textContent = `Recuperação • ${(PROFILE_META[role]?.label || role).toUpperCase()}`;
        if (qSel) {
            const qs = RECOVERY_QUESTIONS[role] || RECOVERY_QUESTIONS.agent;
            qSel.innerHTML = qs.map(q => `<option value="${escapeHtml(q)}">${escapeHtml(q)}</option>`).join("");
        }
    };

    window.checkProfileRecovery = async function() {
        const role = document.getElementById("sep-rec-role")?.value || "agent";
        const uname = (document.getElementById("sep-rec-username")?.value || "").trim().replace(/^@/, "");
        const q = document.getElementById("sep-rec-q")?.value || "";
        const a = (document.getElementById("sep-rec-a")?.value || "").trim().toLowerCase();
        const statusEl = document.getElementById("sep-rec-status");

        if (!uname || !a) {
            statusEl.textContent = "Preencha usuário e resposta.";
            return;
        }

        const { data, error } = await window.sbClient
            .from("profiles")
            .select("username, account_type, recovery_question, recovery_answer_hash")
            .eq("username", uname)
            .maybeSingle();

        if (error || !data) {
            statusEl.textContent = "Usuário não encontrado.";
            return;
        }
        if ((data.account_type || "agent") !== role) {
            statusEl.textContent = `Conta cadastrada como ${data.account_type || "agent"}, não como ${role}.`;
            return;
        }
        const encoded = btoa(unescape(encodeURIComponent(a)));
        if (data.recovery_question === q && data.recovery_answer_hash === encoded) {
            statusEl.textContent = "Pergunta e resposta confirmadas para este perfil.";
        } else {
            statusEl.textContent = "Resposta de recuperação incorreta.";
        }
    };

    function hookSessionRolePersistence() {
        const origHydrate = window.hydrateAuthenticatedSession;
        if (typeof origHydrate === "function" && !origHydrate.__roleWrapped) {
            const wrapped = async function(authUser) {
                const chosenRole =
                    document.getElementById("chosen-account-role")?.value ||
                    localStorage.getItem(PENDING_PROFILE_STORAGE_KEY);
                const recQ = document.getElementById("sep-recovery-question")?.value;
                const recA = (document.getElementById("sep-recovery-answer")?.value || "").trim().toLowerCase();

                if (authUser?.id && chosenRole) {
                    const { data: existingProf } = await window.sbClient
                        .from("profiles")
                        .select("account_type, recovery_answer_hash")
                        .eq("id", authUser.id)
                        .maybeSingle();

                    const updatePayload = {};
                    // Se o perfil ainda está no default 'agent' e o usuário escolheu outro na aba de cadastro, aplica o perfil escolhido
                    if ((!existingProf?.account_type || existingProf.account_type === "agent") && chosenRole !== "agent") {
                        updatePayload.account_type = chosenRole;
                    } else if (!existingProf?.account_type) {
                        updatePayload.account_type = chosenRole;
                    }

                    if (recQ && recA && !existingProf?.recovery_answer_hash) {
                        updatePayload.recovery_question = recQ;
                        updatePayload.recovery_answer_hash = btoa(unescape(encodeURIComponent(recA)));
                    }

                    if (Object.keys(updatePayload).length > 0) {
                        await window.sbClient.from("profiles").update(updatePayload).eq("id", authUser.id);
                    }
                }

                await origHydrate.call(this, authUser);
                localStorage.removeItem(PENDING_PROFILE_STORAGE_KEY);
                applyRoleVisibility();
            };
            wrapped.__roleWrapped = true;
            window.hydrateAuthenticatedSession = wrapped;
        }
    }

    function applyRoleVisibility() {
        const p = window.currentUserProfile;
        if (!p) return;
        const acc = p.account_type || "agent";
        const isAg = acc === "agent";

        // Boletins de ocorrência só podem ser acessados por agentes (de qualquer divisão)
        const boNav = document.getElementById("nav-bo-occurrences");
        if (boNav) boNav.classList.toggle("hidden", !isAg);

        // Ferramentas internas exclusivas de agentes
        ["nav-dossiers", "nav-occurrences", "nav-fbidocs", "nav-arsenal", "nav-chat", "nav-comms", "nav-productivity"].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.classList.toggle("hidden", !isAg);
        });
    }

    // ------------------------------------------------------------------------
    // 2. ABAS DEDICADAS (PRODUTIVIDADE & BOLETINS) SEM ESCONDER OUTROS PAINÉIS
    // ------------------------------------------------------------------------
    function injectDedicatedWorkspaces() {
        const sidebarNav = document.querySelector("aside nav");
        const appContainer = document.querySelector("#app-screen > div.flex-1") || document.getElementById("app-screen");
        if (!sidebarNav || !appContainer || document.getElementById("nav-bo-occurrences")) return;

        sidebarNav.insertAdjacentHTML("beforeend", `
            <button type="button" id="nav-productivity"
                class="w-auto lg:w-full text-left px-3 py-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-900/70 flex items-center gap-2 transition">
                <i data-lucide="trending-up" class="w-4 h-4 shrink-0 text-amber-400"></i> <span>PRODUTIVIDADE</span>
            </button>
            <button type="button" id="nav-bo-occurrences"
                class="w-auto lg:w-full text-left px-3 py-2 rounded-xl text-blue-300 hover:bg-slate-900/70 flex items-center gap-2 transition">
                <i data-lucide="file-warning" class="w-4 h-4 shrink-0 text-blue-400"></i> <span>BOLETINS DE OCORRÊNCIA</span>
            </button>
        `);

        appContainer.insertAdjacentHTML("beforeend", `
            <main id="workspace-productivity" class="hidden flex-1 w-full p-4 sm:p-6 space-y-6">
                <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div class="glass-panel rounded-2xl p-4 border border-amber-500/40">
                        <span class="text-[10px] font-mono-tech text-amber-400 uppercase">Reputação (REP)</span>
                        <span id="prod-kpi-rep" class="text-2xl font-bold text-white font-mono-tech block mt-1">0 REP</span>
                    </div>
                    <div class="glass-panel rounded-2xl p-4 border border-slate-800">
                        <span class="text-[10px] font-mono-tech text-blue-400 uppercase">Salário-Base</span>
                        <span id="prod-kpi-base" class="text-2xl font-bold text-white font-mono-tech block mt-1">R$ 0,00</span>
                    </div>
                    <div class="glass-panel rounded-2xl p-4 border border-slate-800">
                        <span class="text-[10px] font-mono-tech text-emerald-400 uppercase">Ganhos por Atividades</span>
                        <span id="prod-kpi-bonus" class="text-2xl font-bold text-emerald-300 font-mono-tech block mt-1">+ R$ 0,00</span>
                    </div>
                    <div class="glass-panel rounded-2xl p-4 border border-emerald-500/50 bg-emerald-950/20">
                        <span class="text-[10px] font-mono-tech text-emerald-300 uppercase">Total Calculado</span>
                        <span id="prod-kpi-total" class="text-2xl font-bold text-white font-mono-tech block mt-1">R$ 0,00</span>
                    </div>
                </section>

                <section class="glass-panel rounded-2xl p-4 border border-slate-800 space-y-2">
                    <h3 class="text-xs font-mono-tech text-amber-300 uppercase font-bold">
                        Valor em Tempo Real por Categoria (REP & Acréscimo)
                    </h3>
                    <div id="prod-live-values-table" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs"></div>
                </section>

                <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <section class="lg:col-span-5 glass-panel rounded-2xl p-5 border border-slate-800 space-y-3 h-fit">
                        <h3 class="text-sm font-bold text-white uppercase">Registrar Atividade Realizada</h3>
                        <form onsubmit="handleMemberAddActivity(event)" class="space-y-3">
                            <select id="prod-cat-select" onchange="renderSelectedItemLiveValue()" required
                                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></select>
                            <div id="prod-selected-item-badge" class="bg-slate-950 border border-blue-500/30 rounded-xl px-3 py-2 text-xs font-mono-tech text-blue-300">
                                Valor do item: -- REP | +R$ 0,00
                            </div>
                            <input type="text" id="prod-act-title" required placeholder="Título da atividade"
                                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                            <textarea id="prod-act-desc" rows="3" required placeholder="O que foi realizado..."
                                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></textarea>
                            <input type="file" id="prod-act-file" required accept="image/png,image/jpeg"
                                class="w-full text-xs text-slate-300 bg-slate-950 border border-slate-700 rounded-xl p-1.5">
                            <button type="submit" id="btn-prod-add" class="w-full accent-btn text-white font-semibold py-2.5 rounded-xl text-xs font-mono-tech uppercase">
                                ENVIAR ATIVIDADE
                            </button>
                        </form>
                    </section>

                    <section class="lg:col-span-7 glass-panel rounded-2xl p-5 border border-slate-800 space-y-3">
                        <h3 class="text-sm font-bold text-white uppercase">Meus Registros na Produtividade</h3>
                        <div id="prod-my-list" class="space-y-2.5 max-h-[520px] overflow-y-auto"></div>
                    </section>
                </div>

                <section id="prod-command-box" class="hidden grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
                    <div class="lg:col-span-7 glass-panel rounded-2xl p-5 border border-amber-500/40 space-y-3">
                        <h3 class="text-sm font-bold text-amber-300 uppercase">
                            Conferência (Admin Suprema & Líderes)
                        </h3>
                        <div id="prod-command-queue" class="space-y-3 max-h-[520px] overflow-y-auto"></div>
                    </div>
                    <div class="lg:col-span-5 glass-panel rounded-2xl p-5 border border-emerald-500/30 space-y-3 h-fit">
                        <h3 class="text-xs font-mono-tech text-emerald-300 uppercase font-bold">
                            Configurar REP e Acréscimo (Admin Suprema & Líderes)
                        </h3>
                        <div id="prod-command-rules" class="space-y-2"></div>
                    </div>
                </section>
            </main>

            <main id="workspace-bo-occurrences" class="hidden flex-1 w-full p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section class="lg:col-span-5 glass-panel rounded-2xl p-5 border border-slate-800 space-y-4 h-fit">
                    <h2 class="text-sm font-bold text-white uppercase">Registrar Boletim de Ocorrência</h2>
                    <form onsubmit="handleRegisterOccurrence(event)" class="space-y-3">
                        <div>
                            <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Ocorrência (Obrigatório)</label>
                            <input type="text" id="bo-incident-type" required placeholder="Ex: Furto, Ameaça, Fraude..."
                                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                        </div>
                        <div>
                            <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Lugar Onde Foi Cometida (Obrigatório)</label>
                            <input type="text" id="bo-incident-location" required placeholder="Local exato ou referência"
                                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white">
                        </div>
                        <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-2">
                            <label class="flex items-center gap-2 text-xs text-amber-300 font-mono-tech cursor-pointer">
                                <input type="checkbox" id="bo-is-anonymous" onchange="toggleAnonymousBoFields()" class="rounded">
                                <span>Denúncia anônima (+)</span>
                            </label>
                            <div id="bo-identified-box" class="space-y-2">
                                <input type="text" id="bo-reporter-name" placeholder="Nome da pessoa"
                                    class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white">
                                <input type="url" id="bo-community-url" placeholder="Link do perfil na comunidade (https://...)"
                                    class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white">
                            </div>
                        </div>
                        <div>
                            <label class="block text-[11px] font-mono-tech text-slate-400 uppercase mb-1">Relato</label>
                            <textarea id="bo-narrative" rows="3" required placeholder="Descreva os fatos..."
                                class="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"></textarea>
                        </div>
                        <button type="submit" class="w-full accent-btn text-white font-semibold py-2.5 rounded-xl text-xs font-mono-tech uppercase">
                            REGISTRAR BOLETIM
                        </button>
                    </form>
                </section>

                <section class="lg:col-span-7 glass-panel rounded-2xl p-5 border border-slate-800 space-y-4">
                    <div class="flex items-center justify-between">
                        <h2 class="text-sm font-bold text-white uppercase">Boletins Registrados (Somente Agentes)</h2>
                        <button type="button" onclick="loadBoOccurrences()" class="px-3 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono-tech text-white">ATUALIZAR</button>
                    </div>
                    <div id="bo-feed-list" class="space-y-3 max-h-[600px] overflow-y-auto"></div>
                </section>
            </main>
        `);

        // Alterna apenas entre os dois painéis novos sem mexer no restante da tela
        const navProd = document.getElementById("nav-productivity");
        const navBo = document.getElementById("nav-bo-occurrences");
        const pProd = document.getElementById("workspace-productivity");
        const pBo = document.getElementById("workspace-bo-occurrences");

        navProd?.addEventListener("click", async () => {
            pBo?.classList.add("hidden");
            pProd?.classList.remove("hidden");
            await window.loadProductivityArea();
            if (window.lucide) window.lucide.createIcons();
        });

        navBo?.addEventListener("click", async () => {
            pProd?.classList.add("hidden");
            pBo?.classList.remove("hidden");
            await window.loadBoOccurrences();
            if (window.lucide) window.lucide.createIcons();
        });

        document.addEventListener("click", (ev) => {
            const clickedBtn = ev.target.closest("aside nav button");
            if (!clickedBtn) return;
            if (clickedBtn.id !== "nav-productivity" && clickedBtn.id !== "nav-bo-occurrences") {
                pProd?.classList.add("hidden");
                pBo?.classList.add("hidden");
            }
        });
    }

    // ------------------------------------------------------------------------
    // 3. REGISTRO DE BOLETIM COM citizen_id GARANTIDO
    // ------------------------------------------------------------------------
    window.toggleAnonymousBoFields = function() {
        const isAnon = Boolean(document.getElementById("bo-is-anonymous")?.checked);
        document.getElementById("bo-identified-box")?.classList.toggle("hidden", isAnon);
    };

    window.handleRegisterOccurrence = async function(e) {
        e.preventDefault();

        const { data: authData } = await window.sbClient.auth.getUser();
        const uid = authData?.user?.id || window.currentUserProfile?.id;
        if (!uid) {
            showToast("Sessão expirada. Faça login novamente.");
            return;
        }

        const incidentType = (document.getElementById("bo-incident-type")?.value || "").trim();
        const incidentLocation = (document.getElementById("bo-incident-location")?.value || "").trim();
        const narrative = (document.getElementById("bo-narrative")?.value || "").trim();
        const isAnonymous = Boolean(document.getElementById("bo-is-anonymous")?.checked);
        const reporterName = isAnonymous
            ? null
            : ((document.getElementById("bo-reporter-name")?.value || "").trim() || window.currentUserProfile?.name || window.currentUserProfile?.username || "Usuário");
        const communityUrl = isAnonymous ? null : ((document.getElementById("bo-community-url")?.value || "").trim() || null);

        if (!incidentType || !incidentLocation) {
            showToast("Ocorrência e lugar onde foi cometida são obrigatórios.");
            return;
        }

        const protocol = `BO-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

        const { error } = await window.sbClient
            .from("citizen_occurrences")
            .insert({
                protocol_number: protocol,
                citizen_id: uid,
                reporter_id: uid,
                reporter_profile_type: window.currentUserProfile?.account_type || "citizen",
                is_anonymous: isAnonymous,
                reporter_name: reporterName,
                community_profile_url: communityUrl,
                incident_type: incidentType,
                incident_location: incidentLocation,
                narrative,
                status: "AGUARDANDO AGENTES"
            });

        if (error) {
            showToast(`Erro ao registrar boletim: ${error.message}`);
            return;
        }

        e.target.reset();
        toggleAnonymousBoFields();
        await window.loadBoOccurrences();
        showToast(`Boletim ${protocol} registrado com sucesso!`);
    };

    window.loadBoOccurrences = async function() {
        const listEl = document.getElementById("bo-feed-list");
        if (!listEl) return;

        if (!isAgentAccount()) {
            listEl.innerHTML = `
                <div class="bg-slate-950 border border-amber-500/30 rounded-xl p-4 text-xs font-mono-tech text-amber-200">
                    Boletim enviado. A consulta de boletins registrados é permitida apenas para agentes (de qualquer divisão).
                </div>
            `;
            return;
        }

        const { data, error } = await window.sbClient
            .from("citizen_occurrences")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            listEl.innerHTML = `<p class="text-xs text-red-400">Erro: ${escapeHtml(error.message)}</p>`;
            return;
        }

        window.occurrencesCache = data || [];
        listEl.innerHTML = window.occurrencesCache.length
            ? window.occurrencesCache.map(o => {
                const anonBadge = o.is_anonymous
                    ? `<span class="px-2 py-0.5 rounded bg-amber-950 text-amber-300 font-mono-tech text-[10px] font-bold">+ DENÚNCIA ANÔNIMA</span>`
                    : `<span class="text-xs font-bold text-emerald-300">${escapeHtml(o.reporter_name || "Não informado")}</span>`;

                const linkHtml = (!o.is_anonymous && o.community_profile_url)
                    ? `<a href="${escapeHtml(o.community_profile_url)}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-mono-tech text-blue-400 underline block">Perfil na comunidade: ${escapeHtml(o.community_profile_url)}</a>`
                    : "";

                return `
                    <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-4 space-y-2">
                        <div class="flex items-center justify-between text-xs font-mono-tech">
                            <span class="text-amber-300 font-bold">${escapeHtml(o.protocol_number)} • ${escapeHtml(o.status)}</span>
                            ${anonBadge}
                        </div>
                        <p class="text-sm font-bold text-white">Ocorrência: ${escapeHtml(o.incident_type)}</p>
                        <p class="text-xs font-mono-tech text-slate-300">Lugar: ${escapeHtml(o.incident_location)}</p>
                        ${linkHtml}
                        <p class="text-xs text-slate-300">${escapeHtml(o.narrative)}</p>
                    </div>
                `;
            }).join("")
            : `<p class="text-xs font-mono-tech text-slate-500">Nenhum boletim registrado.</p>`;
    };

    // ------------------------------------------------------------------------
    // 4. PRODUTIVIDADE (REP & SALÁRIO)
    // ------------------------------------------------------------------------
    window.renderSelectedItemLiveValue = function() {
        const catId = document.getElementById("prod-cat-select")?.value;
        const badge = document.getElementById("prod-selected-item-badge");
        const cat = window.activityCategoriesCache.find(c => c.id === catId);
        if (!badge) return;
        if (!cat) {
            badge.textContent = "Valor do item: -- REP | +R$ 0,00";
            return;
        }
        badge.textContent = `${cat.label}: ${cat.rep_points} REP | +R$ ${Number(cat.salary_bonus).toFixed(2)}`;
    };

    window.handleMemberAddActivity = async function(e) {
        e.preventDefault();
        const btn = document.getElementById("btn-prod-add");
        const file = document.getElementById("prod-act-file")?.files?.[0];
        if (!file || !["image/png", "image/jpeg"].includes(file.type)) {
            showToast("Anexe uma imagem PNG ou JPG.");
            return;
        }

        btn.disabled = true;
        try {
            let ocrText = "Comprovante anexado.";
            if (typeof window.Tesseract !== "undefined") {
                try {
                    const res = await window.Tesseract.recognize(file, "por+eng");
                    ocrText = (res?.data?.text || "").trim().replace(/\s+/g, " ").slice(0, 500) || ocrText;
                } catch (_) {}
            }

            const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
            const path = `activities/${window.currentUserProfile.id}/${Date.now()}_${safeName}`;
            const { error: upErr } = await window.sbClient.storage.from(EVIDENCE_BUCKET).upload(path, file);
            if (upErr) { showToast(upErr.message); return; }

            const { error } = await window.sbClient.from("agent_activities").insert({
                agent_id: window.currentUserProfile.id,
                category_id: document.getElementById("prod-cat-select").value,
                title: document.getElementById("prod-act-title").value.trim(),
                description: document.getElementById("prod-act-desc").value.trim(),
                evidence_path: path,
                evidence_name: file.name,
                evidence_mime: file.type,
                ocr_extracted_text: ocrText,
                status: "PENDENTE"
            });

            if (error) { showToast(error.message); return; }
            e.target.reset();
            await window.loadProductivityArea();
            showToast("Atividade enviada na aba Produtividade!");
        } finally {
            btn.disabled = false;
        }
    };

    window.loadProductivityArea = async function() {
        if (!window.currentUserProfile?.id) return;
        const canCmd = isCommandAuthority();
        const cmdBox = document.getElementById("prod-command-box");
        if (cmdBox) {
            cmdBox.classList.toggle("hidden", !canCmd);
            cmdBox.classList.toggle("grid", canCmd);
        }

        const [catsRes, mineRes, profRes] = await Promise.all([
            window.sbClient.from("activity_categories_config").select("*").eq("active", true).order("rep_points", { ascending: true }),
            window.sbClient.from("agent_activities").select("*, activity_categories_config(label, rep_points, salary_bonus)").eq("agent_id", window.currentUserProfile.id).order("created_at", { ascending: false }),
            window.sbClient.from("profiles").select("total_rep, base_salary").eq("id", window.currentUserProfile.id).single()
        ]);

        window.activityCategoriesCache = catsRes.data || [];
        window.myActivitiesCache = mineRes.data || [];

        const liveTable = document.getElementById("prod-live-values-table");
        if (liveTable) {
            liveTable.innerHTML = window.activityCategoriesCache.map(c => `
                <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-2.5">
                    <p class="font-bold text-white truncate">${escapeHtml(c.label)}</p>
                    <p class="font-mono-tech text-[11px] text-amber-300 mt-0.5">${c.rep_points} REP • +R$ ${Number(c.salary_bonus).toFixed(2)}</p>
                </div>
            `).join("");
        }

        const sel = document.getElementById("prod-cat-select");
        if (sel) {
            sel.innerHTML = window.activityCategoriesCache.map(c =>
                `<option value="${c.id}">${escapeHtml(c.label)} (${c.rep_points} REP / +R$ ${Number(c.salary_bonus).toFixed(2)})</option>`
            ).join("");
            renderSelectedItemLiveValue();
        }

        const baseSalary = Number(profRes.data?.base_salary || 0);
        const totalRep = Number(profRes.data?.total_rep || 0);
        const approvedBonus = window.myActivitiesCache
            .filter(a => a.status === "VISTO_APROVADO")
            .reduce((sum, a) => sum + Number(a.bonus_awarded || 0), 0);

        document.getElementById("prod-kpi-rep").textContent = `${totalRep} REP`;
        document.getElementById("prod-kpi-base").textContent = `R$ ${baseSalary.toFixed(2)}`;
        document.getElementById("prod-kpi-bonus").textContent = `+ R$ ${approvedBonus.toFixed(2)}`;
        document.getElementById("prod-kpi-total").textContent = `R$ ${(baseSalary + approvedBonus).toFixed(2)}`;

        document.getElementById("prod-my-list").innerHTML = window.myActivitiesCache.length
            ? window.myActivitiesCache.map(a => `
                <div class="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-1">
                    <div class="flex justify-between text-xs">
                        <span class="font-bold text-white">${escapeHtml(a.title)}</span>
                        <span class="font-mono-tech ${a.status === "VISTO_APROVADO" ? "text-emerald-400" : "text-amber-300"}">${escapeHtml(a.status)}</span>
                    </div>
                    <p class="text-[11px] font-mono-tech text-blue-300">${escapeHtml(a.activity_categories_config?.label || "")} • +${a.rep_awarded} REP | +R$ ${Number(a.bonus_awarded).toFixed(2)}</p>
                    <p class="text-xs text-slate-300">${escapeHtml(a.description)}</p>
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

            document.getElementById("prod-command-queue").innerHTML = window.commandActivitiesCache.map(a => {
                const author = window.allProfilesMap ? window.allProfilesMap.get(a.agent_id) : null;
                const isSelf = a.agent_id === window.currentUserProfile.id;
                return `
                    <div class="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
                        <div class="flex justify-between text-xs">
                            <span class="font-bold text-white">@${escapeHtml(author?.username || "membro")} • ${escapeHtml(a.title)}</span>
                            <span class="font-mono-tech text-amber-300">${escapeHtml(a.status)}</span>
                        </div>
                        <p class="text-xs text-slate-300">${escapeHtml(a.description)}</p>
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <button type="button" onclick="downloadStorageFile('${EVIDENCE_BUCKET}', '${escapeHtml(a.evidence_path)}', '${escapeHtml(a.evidence_name)}')"
                                class="px-2.5 py-1 rounded bg-slate-800 text-blue-300 text-[10px] font-mono-tech">COMPROVANTE</button>
                            ${a.status === "PENDENTE" && !isSelf ? `
                                <div class="flex gap-2">
                                    <button type="button" onclick="markActivityAsSeen('${a.id}', 'VISTO_APROVADO')"
                                        class="px-2.5 py-1 rounded bg-emerald-600 text-white text-[10px] font-mono-tech">MARCAR COMO VISTO</button>
                                    <button type="button" onclick="markActivityAsSeen('${a.id}', 'RECUSADA')"
                                        class="px-2.5 py-1 rounded bg-red-700 text-white text-[10px] font-mono-tech">RECUSAR</button>
                                </div>
                            ` : ""}
                        </div>
                    </div>
                `;
            }).join("");

            document.getElementById("prod-command-rules").innerHTML = window.activityCategoriesCache.map(c => `
                <div class="flex items-center gap-2 bg-slate-950 p-2 rounded-lg border border-slate-800 text-xs">
                    <span class="flex-1 text-white truncate">${escapeHtml(c.label)}</span>
                    <input type="number" id="rule-rep-${c.id}" value="${c.rep_points}" class="w-16 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-amber-300 font-mono-tech">
                    <input type="number" step="0.01" id="rule-sal-${c.id}" value="${c.salary_bonus}" class="w-20 bg-slate-900 border border-slate-700 rounded px-1.5 py-1 text-emerald-300 font-mono-tech">
                    <button type="button" onclick="updateCategoryValuesCommand('${c.id}')" class="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-mono-tech">SALVAR</button>
                </div>
            `).join("");
        }
    };

    window.markActivityAsSeen = async function(actId, newStatus) {
        if (!isCommandAuthority()) {
            showToast("Apenas Admin Suprema e Líderes podem marcar como visto.");
            return;
        }
        const { error } = await window.sbClient.from("agent_activities").update({
            status: newStatus,
            reviewed_by: window.currentUserProfile.id,
            reviewed_at: new Date().toISOString()
        }).eq("id", actId);
        if (error) { showToast(error.message); return; }
        await window.loadProductivityArea();
        showToast("Atividade conferida e ganho calculado!");
    };

    window.updateCategoryValuesCommand = async function(catId) {
        if (!isCommandAuthority()) {
            showToast("Apenas Admin Suprema e Líderes podem alterar valores.");
            return;
        }
        const repVal = parseInt(document.getElementById(`rule-rep-${catId}`).value, 10) || 0;
        const salVal = parseFloat(document.getElementById(`rule-sal-${catId}`).value) || 0;
        const { error } = await window.sbClient.from("activity_categories_config").update({
            rep_points: repVal,
            salary_bonus: salVal,
            updated_by: window.currentUserProfile.id,
            updated_at: new Date().toISOString()
        }).eq("id", catId);
        if (error) { showToast(error.message); return; }
        await window.loadProductivityArea();
        showToast("Valores de REP e salário atualizados!");
    };

    function boot() {
        createSeparateAuthTabs();
        injectDedicatedWorkspaces();
        hookSessionRolePersistence();
        applyRoleVisibility();
        if (window.lucide) window.lucide.createIcons();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot);
    } else {
        boot();
    }
})();
