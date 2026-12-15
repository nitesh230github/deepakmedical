/* =========================================================
   search.js  -  Deepak Medical Agency: smart search
   ---------------------------------------------------------
   Kya karta hai:
     - Product naam, salt, company, category, uses sab me dhundhta hai
     - Typo sudhaarta hai (calpl -> calpol) aur "kya aap ye dhoondh rahe the?" dikhata hai
     - Hinglish synonyms (bukhar, sardi, sugar...) ko medicine ke naam/salt me badalta hai
     - Autocomplete dropdown: products + salt + company suggestions
     - Relevance ke hisaab se ranking

   Use:
     SearchEngine.init({ input, products, onSubmit, onSelect, liveFilter })
     SearchEngine.setProducts(newList)     // jab products phir load hon

   Ye file koi network call nahi karti. Sab products ki list pehle se memory me hoti hai.
========================================================= */
const SearchEngine = (() => {

    const CFG = {
        MAX_SUGGEST: 8,        // dropdown me kitne product dikhane
        MAX_RESULTS: 200,      // result list me max
        MIN_CHARS: 2,          // itne akshar ke baad hi search
        DEBOUNCE_MS: 80,
        MAX_SALTS: 3,
        MAX_COMPANIES: 3
    };

    // Kis field me match mile to kitna weight
    const FIELD_W = { name: 10, salt: 8, keyw: 6, company: 6, cat: 3, uses: 2 };

    // Ye chhote shabd search me ginne nahi (units, form ke noise)
    const UNIT_WORDS = new Set([
        "tab","tabs","tablet","tablets","cap","caps","capsule","syp","syrup","ml","gm","gms",
        "g","mg","kg","pcs","pc","pic","of","the","and","in","for","pack","n"
    ]);

    /* -------- SYNONYMS (Hinglish / common naam -> medicine ke naam, salt, category) --------
       Naya shabd jodna ho to yahin add karein. Value single shabd hona chahiye (space nahi). */
    const SYN = {
        bukhar: ["fever", "paracetamol", "crocin", "calpol", "dolo"],
        fever: ["bukhar", "paracetamol"],
        dard: ["pain", "painkiller", "ibuprofen", "diclofenac", "aceclofenac"],
        pain: ["dard", "painkiller"],
        painkiller: ["pain", "dard"],
        sujan: ["swelling", "inflammation", "diclofenac"],
        sardi: ["cold", "cough", "flu"],
        cold: ["sardi", "flu"],
        jukam: ["cold", "flu", "sardi"],
        khansi: ["cough", "kuff", "benadryl"],
        cough: ["khansi", "kuff"],
        sugar: ["diabetes", "metformin", "glimepiride", "madhumeh"],
        madhumeh: ["diabetes", "sugar", "metformin"],
        diabetes: ["sugar", "metformin", "madhumeh"],
        bp: ["hypertension", "amlodipine", "telmisartan", "losartan"],
        hypertension: ["bp", "amlodipine", "telmisartan"],
        thyroid: ["levothyroxine", "thyronorm", "thyrox"],
        acidity: ["gas", "pantoprazole", "omeprazole", "antacid", "rabeprazole"],
        gas: ["acidity", "antacid"],
        pet: ["stomach", "digestive", "acidity", "gas"],
        stomach: ["pet", "digestive"],
        dast: ["diarrhea", "diarrhoea", "ors", "loose"],
        loose: ["dast", "diarrhea"],
        kabz: ["constipation", "isabgol"],
        constipation: ["kabz", "isabgol"],
        jigar: ["liver"],
        liver: ["jigar"],
        aankh: ["eye"],
        eye: ["aankh"],
        kaan: ["ear"],
        ear: ["kaan"],
        daant: ["dental", "tooth", "oral"],
        dental: ["daant", "tooth"],
        khujli: ["itching", "skin", "allergy"],
        itching: ["khujli"],
        muhase: ["acne", "pimples"],
        acne: ["muhase", "pimples"],
        daad: ["fungal", "fungus", "ringworm", "antifungal"],
        fungal: ["daad", "antifungal"],
        jalan: ["burn"],
        chot: ["wound", "injury", "cut", "bandage"],
        ghav: ["wound", "antibiotic"],
        kamzori: ["weakness", "vitamin", "tonic"],
        taqat: ["vitamin", "tonic"],
        khoon: ["iron", "hemoglobin", "haemoglobin"],
        hemoglobin: ["khoon", "iron"],
        mahila: ["women", "female", "period"],
        purush: ["men", "male"],
        bachche: ["baby", "child", "kids"],
        baby: ["bachche", "child"],
        ayurvedic: ["herbal", "ayurveda"],
        herbal: ["ayurvedic"],
        immunity: ["chyawanprash", "vitamin"],
        sanitary: ["pad", "napkin"],
        pad: ["sanitary", "napkin"],
        diaper: ["diapers", "pants"],
        diapers: ["diaper"],
        ors: ["electrolyte", "oral", "rehydration"],
        electrolyte: ["ors"],
        infection: ["antibiotic"],
        antibiotic: ["infection"]
    };

    /* -------- helpers -------- */
    function normalize(s){
        return String(s ?? "")
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "")   // accent hatao
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, " ")                          // symbols/punctuation -> space
            .trim();
    }

    function tokenize(s){
        return normalize(s).split(" ").filter(t => t && !UNIT_WORDS.has(t));
    }

    /* Edit distance, max se zyada ho to jaldi ruk jao (fast) */
    function lev(a, b, max){
        if(Math.abs(a.length - b.length) > max) return max + 1;
        let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
        for(let i = 1; i <= a.length; i++){
            const cur = [i];
            let rowMin = i;
            for(let j = 1; j <= b.length; j++){
                const cost = a[i - 1] === b[j - 1] ? 0 : 1;
                const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
                cur[j] = v;
                if(v < rowMin) rowMin = v;
            }
            if(rowMin > max) return max + 1;
            prev = cur;
        }
        return prev[b.length];
    }

    /* Kitni galti chalegi: chhote shabd me 0, 4-6 akshar me 1, 7+ me 2 */
    const maxDist = t => t.length >= 7 ? 2 : t.length >= 4 ? 1 : 0;

    function esc(v){
        return String(v ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
    }

    /* Query ke shabd text me highlight karo (<mark>) */
    function hl(text, query){
        const safe = esc(text);
        const words = normalize(query).split(" ").filter(w => w.length >= 2);
        if(!words.length) return safe;
        const re = new RegExp("(" + words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "gi");
        return safe.replace(re, "<mark>$1</mark>");
    }

    /* -------- index -------- */
    let docs = [];          // [{ p, f: {name:Set, salt:Set,...}, nName, nSalt, nCompany }]
    let vocab = new Set();  // sab products ke unique shabd
    let vocabArr = [];

    function setProducts(list){
        vocab = new Set();
        docs = (list || []).map(p => {
            const f = {
                name:    new Set(tokenize(p.name)),
                salt:    new Set(tokenize(p.saltContent)),
                keyw:    new Set(tokenize(p.keywords)),       // optional: agar column ho
                company: new Set(tokenize(p.company)),
                cat:     new Set(tokenize([p.category, p.subcategory].join(" "))),
                uses:    new Set(tokenize(p.uses))
            };
            Object.values(f).forEach(set => set.forEach(t => vocab.add(t)));
            return { p, f, nName: normalize(p.name), nSalt: normalize(p.saltContent), nCompany: normalize(p.company) };
        });
        vocabArr = [...vocab];
    }

    /* -------- query ko "terms" me todna (typo + synonym expansion) -------- */
    function buildTerms(query){
        return tokenize(query).map(t => {
            const variants = [{ tok: t, w: 1 }];          // asli shabd (sabse zyada weight)
            let fix = null;

            const hasExact = vocab.has(t);
            const hasPrefix = !hasExact && t.length >= 3 && vocabArr.some(v => v.startsWith(t));

            // Typo: koi bhi shabd na mile to sabse paas wale shabd
            if(!hasExact && !hasPrefix && t.length >= 4){
                const md = maxDist(t);
                const cands = vocabArr
                    .map(v => [v, lev(t, v, md)])
                    .filter(x => x[1] <= md)
                    .sort((a, b) => a[1] - b[1] || a[0].length - b[0].length)
                    .slice(0, 4);
                cands.forEach(([v]) => variants.push({ tok: v, w: 0.7 }));
                if(cands.length) fix = cands[0][0];
            }

            // Synonyms (kam weight)
            (SYN[t] || []).forEach(s => tokenize(s).forEach(x => variants.push({ tok: x, w: 0.6 })));

            return { orig: t, variants, fix };
        });
    }

    /* -------- ek product ka score -------- */
    function scoreDoc(d, terms, qNorm){
        let total = 0, matched = 0;

        for(const term of terms){
            let best = 0;
            for(const v of term.variants){
                for(const key in FIELD_W){
                    const set = d.f[key];
                    let s = 0;
                    if(set.has(v.tok)){
                        s = FIELD_W[key] * v.w;                            // exact shabd
                    }else if(v.tok.length >= 3){
                        for(const t of set){                               // prefix (calp -> calpol)
                            if(t.startsWith(v.tok)){ s = FIELD_W[key] * v.w * 0.6; break; }
                        }
                    }
                    if(s > best) best = s;
                }
            }
            if(best > 0){ total += best; matched++; }
        }

        if(matched === 0) return 0;
        // Multi-word query me zyada shabd milne chahiye (60% ya usse zyada)
        const need = terms.length === 1 ? 1 : Math.ceil(terms.length * 0.6);
        if(matched < need) return 0;

        // Bonus: poora query naam me shuru ho / naam me ho / salt me ho
        if(qNorm){
            if(d.nName.startsWith(qNorm)) total += 30;
            else if(d.nName.includes(qNorm)) total += 15;
            if(d.nSalt && d.nSalt.includes(qNorm)) total += 10;
        }
        if(d.p.bestseller) total += 3;
        if(d.p.inStock === false) total *= 0.6;                            // stock me nahi: neeche
        total -= d.nName.length * 0.001;                                   // barabar score me chhota naam upar
        return total;
    }

    /* -------- search -------- */
    function search(query){
        const q = String(query || "").trim();
        const empty = { results: [], suggestSalts: [], suggestCompanies: [], corrected: null };
        if(normalize(q).length < CFG.MIN_CHARS) return empty;

        const terms = buildTerms(q);
        if(!terms.length) return empty;
        const qNorm = normalize(q);

        const scored = [];
        for(const d of docs){
            const s = scoreDoc(d, terms, qNorm);
            if(s > 0) scored.push({ d, s });
        }
        scored.sort((a, b) => b.s - a.s);

        const results = scored.slice(0, CFG.MAX_RESULTS).map(x => x.d.p);

        // Salt aur company ke suggestions: top results se, unique
        const suggestSalts = uniqueBy(scored.slice(0, 40).map(x => x.d.p.saltContent), CFG.MAX_SALTS);
        const suggestCompanies = uniqueBy(scored.slice(0, 40).map(x => x.d.p.company), CFG.MAX_COMPANIES);

        // "Kya aap ye dhoondh rahe the?": sirf tab jab typo sudhara ho
        let corrected = null;
        if(terms.some(t => t.fix)){
            corrected = terms.map(t => t.fix || t.orig).join(" ");
        }

        return { results, suggestSalts, suggestCompanies, corrected };
    }

    /* Khaali aur duplicate hata kar pehle "n" unique values */
    function uniqueBy(values, n){
        const seen = new Set(), out = [];
        for(const v of values){
            const raw = String(v || "").trim();
            const k = normalize(raw);
            if(!k || seen.has(k)) continue;
            seen.add(k); out.push(raw);
            if(out.length >= n) break;
        }
        return out;
    }

    /* -------- UI: input ke saath dropdown -------- */
        function injectStyle(){
        if(document.getElementById("sx-style")) return;
        const st = document.createElement("style");
        st.id = "sx-style";
        st.textContent = `
.sx-wrap{position:relative}

/* Dropdown box: header ka white text inherit na ho, isliye sab kuch explicit */
.sx-box,
.sx-box *{
    color:#111 !important;
    font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif !important;
    text-transform:none !important;
    letter-spacing:normal !important;
    text-shadow:none !important;
    text-decoration:none !important;
    line-height:1.3 !important;
}
.sx-box{
    position:absolute;
    top:100%;
    left:0;
    width:max(100%, 300px);
    max-width:95vw;
    z-index:9999;
    margin-top:4px;
    background:#fff !important;
    border:1px solid #ccc;
    border-radius:8px;
    box-shadow:0 6px 18px rgba(0,0,0,.18);
    max-height:70vh;
    overflow-y:auto;
    display:none;
    text-align:left;
    -webkit-overflow-scrolling:touch;
}
.sx-box.open{display:block}

/* "Kya aap ye dhoondh rahe the" */
.sx-hint{
    padding:6px 10px;
    font-size:13px;
    background:#fff8e1 !important;
    border-bottom:1px solid #eee;
}
.sx-hint a{color:#0a7d4f !important;font-weight:600;cursor:pointer;text-decoration:underline !important}

/* Group heading (Salt / Company / Products) */
.sx-grp{
    font-size:10px;
    color:#666 !important;
    padding:6px 10px 2px;
    text-transform:uppercase !important;
    letter-spacing:.4px !important;
    background:#fafafa !important;
    border-bottom:1px solid #f0f0f0;
}

/* Ek item: chhota aur tight, taaki mobile par zyada items dikhein */
.sx-item{
    padding:6px 10px;
    cursor:pointer;
    display:flex;
    justify-content:space-between;
    align-items:center;
    gap:8px;
    border-bottom:1px solid #f3f3f3;
    background:#fff !important;
}
.sx-item:last-child{border-bottom:none}
.sx-item:hover,.sx-item.active{background:#eef7f1 !important}

/* Highlight (query ka hissa) */
.sx-item mark,
.sx-box mark{
    background:#fff3b0 !important;
    color:#111 !important;
    padding:0 1px;
    border-radius:2px;
}

.sx-name{font-weight:600;font-size:13px}
.sx-sub{
    font-size:11px;
    color:#555 !important;
    white-space:nowrap;
    overflow:hidden;
    text-overflow:ellipsis;
    max-width:40%;
    flex-shrink:0;
}
.sx-prod .sx-main{min-width:0;flex:1}
.sx-prod .sx-sub.sx-meta{
    max-width:none;
    white-space:normal;
    font-size:11px;
    color:#666 !important;
    margin-top:1px;
}
.sx-prod .sx-price{font-size:12px;font-weight:700;color:#111 !important;flex-shrink:0}

.sx-empty{padding:10px;color:#555 !important;font-size:13px}`;
        document.head.appendChild(st);
    }

    let opts = {};
    let box = null, inputEl = null, timer = null;
    let shown = { products: [], salts: [], companies: [], corrected: null, q: "" };
    let activeIdx = -1;

    function init(options){
        opts = Object.assign({ liveFilter: false }, options);
        inputEl = opts.input;
        if(!inputEl) return;
        injectStyle();

        // Input ko relative wrapper me daalo (dropdown uske neeche dikhe)
        if(!inputEl.parentNode.classList.contains("sx-wrap")){
            const wrap = document.createElement("div");
            wrap.className = "sx-wrap";
            inputEl.parentNode.insertBefore(wrap, inputEl);
            wrap.appendChild(inputEl);
        }
        box = document.createElement("div");
        box.className = "sx-box";
        box.setAttribute("role", "listbox");
        inputEl.parentNode.appendChild(box);

        setProducts(opts.products || []);
        inputEl.setAttribute("autocomplete", "off");

        inputEl.addEventListener("input", () => {
            clearTimeout(timer);
            timer = setTimeout(onType, CFG.DEBOUNCE_MS);
        });
        inputEl.addEventListener("keydown", onKey);
        inputEl.addEventListener("blur", () => setTimeout(hide, 150));
        inputEl.addEventListener("focus", () => { if(inputEl.value.trim().length >= CFG.MIN_CHARS) onType(); });

        // Dropdown par click/tap: mousedown par preventDefault taaki input ka focus na jaye
        box.addEventListener("mousedown", e => {
            e.preventDefault();
            const fix = e.target.closest("[data-fix]");
            if(fix){ inputEl.value = fix.dataset.fix; return submit(fix.dataset.fix); }
            const item = e.target.closest(".sx-item");
            if(item) choose(item);
        });
    }

    function setProductsList(list){ setProducts(list); }

    function onType(){
        const q = inputEl.value.trim();
        if(normalize(q).length < CFG.MIN_CHARS){
            hide();
            if(opts.liveFilter && !q) opts.onSubmit && opts.onSubmit("", opts.products || []);
            return;
        }
        const r = search(q);
        shown = {
            products: r.results.slice(0, CFG.MAX_SUGGEST),
            salts: r.suggestSalts,
            companies: r.suggestCompanies,
            corrected: r.corrected,
            q
        };
        renderBox(r.results.length);
        if(opts.liveFilter && opts.onSubmit) opts.onSubmit(q, r.results);
    }

        function renderBox(total){
        const { products, salts, companies, corrected, q } = shown;
        let html = "";

        // 1. Typo wala suggestion (sabse upar, sirf jab zaroori ho)
        if(corrected && corrected.toLowerCase() !== q.toLowerCase()){
            html += `<div class="sx-hint">Kya aap ye dhoondh rahe the: <a data-fix="${esc(corrected)}">${esc(corrected)}</a>?</div>`;
        }

        // 2. Products sabse pehle
        if(products.length){
            html += `<div class="sx-grp">Products${total > products.length ? " (" + total + " mile)" : ""}</div>` + products.map((p, i) =>
                `<div class="sx-item sx-prod" data-kind="prod" data-i="${i}">
                    <div class="sx-main"><div class="sx-name">${hl(p.name, q)}</div>
                    <div class="sx-sub sx-meta">${esc(p.company || "")}${p.packing ? " · " + esc(p.packing) : ""}${p.saltContent ? " · " + esc(p.saltContent) : ""}</div></div>
                    <span class="sx-price">${p.price != null ? "₹" + esc(p.price) : ""}</span>
                </div>`).join("");
        }

        // 3. Salt uske baad
        if(salts.length){
            html += `<div class="sx-grp">Salt / composition</div>` + salts.map(s =>
                `<div class="sx-item" data-kind="salt" data-val="${esc(s)}"><span class="sx-name">${hl(s, q)}</span><span class="sx-sub">salt</span></div>`).join("");
        }

        // 4. Company sabse last
        if(companies.length){
            html += `<div class="sx-grp">Company</div>` + companies.map(c =>
                `<div class="sx-item" data-kind="company" data-val="${esc(c)}"><span class="sx-name">${hl(c, q)}</span><span class="sx-sub">company</span></div>`).join("");
        }

        if(!html){
            html = `<div class="sx-empty">"${esc(q)}" ke liye kuch nahi mila. Spelling check karein, ya salt ka naam likhkar dekhein.</div>`;
        }

        box.innerHTML = html;
        activeIdx = -1;
        box.classList.add("open");
    }

    function hide(){
        if(box) box.classList.remove("open");
        activeIdx = -1;
    }

    function onKey(e){
        const items = box ? [...box.querySelectorAll(".sx-item")] : [];
        if(e.key === "ArrowDown" || e.key === "ArrowUp"){
            if(!box.classList.contains("open") || !items.length) return;
            e.preventDefault();
            activeIdx = (activeIdx + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
            items.forEach((el, i) => el.classList.toggle("active", i === activeIdx));
            items[activeIdx].scrollIntoView({ block: "nearest" });
        }else if(e.key === "Enter"){
            e.preventDefault();
            if(activeIdx >= 0 && items[activeIdx]) choose(items[activeIdx]);
            else submit(inputEl.value.trim());
        }else if(e.key === "Escape"){
            hide();
        }
    }

    function choose(item){
        const kind = item.dataset.kind;
        if(kind === "prod"){
            const p = shown.products[Number(item.dataset.i)];
            hide();
            if(opts.onSelect) return opts.onSelect(p);
            if(p && p.url) return (window.location.href = p.url);
            inputEl.value = p.name;
            return submit(p.name);
        }
        // salt / company: wahi shabd search karo
        const val = item.dataset.val;
        inputEl.value = val;
        submit(val);
    }

    function submit(q){
        hide();
        const r = search(q);
        if(opts.onSubmit) opts.onSubmit(q, r.results);
        return r;
    }

    return { init, setProducts: setProductsList, search };

})();
