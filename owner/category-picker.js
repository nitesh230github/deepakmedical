/* owner/category-picker.js
   Supabase category_master se Main Category -> Subcategory dropdown bharta hai.
   Requires: SUPABASE_CONFIG (supabase.js) pehle load ho. */

const CategoryPicker = (() => {

    let cache = null;

    /* Master list Supabase se (ek baar load, phir cache) */
    async function load(){
        if(cache) return cache;

        const cfg = SUPABASE_CONFIG;
        const url = `${cfg.URL}/rest/v1/category_master` +
                    `?select=main_category,subcategory,main_sort,sub_sort` +
                    `&is_active=eq.true&order=main_sort.asc,sub_sort.asc`;

        const res = await fetch(url, { headers: { apikey: cfg.PUBLISHABLE_KEY } });
        if(!res.ok) throw new Error("Category load nahi hui: HTTP " + res.status);

        const rows = await res.json();
        const groups = [];

        rows.forEach(r => {
            let g = groups.find(x => x.main === r.main_category);
            if(!g){
                g = { main: r.main_category, subs: [] };
                groups.push(g);
            }
            g.subs.push(r.subcategory);
        });

        cache = groups;
        return groups;
    }

    /* select me options bharna */
    function fill(select, items, selected, placeholder){
        select.innerHTML = "";
        select.add(new Option(placeholder, ""));
        items.forEach(v => select.add(new Option(v, v)));
        select.value = items.includes(selected) ? selected : "";
    }

    /* Main + Subcategory select ko jodna.
       opts.placeholder: "-- Chuniye --" ya filter ke liye "Sab" */
    function bind(mainSel, subSel, groups, initMain = "", initSub = "", opts = {}){
        const ph = opts.placeholder || "-- Chuniye --";

        const refreshSub = (main, selSub) => {
            const g = groups.find(x => x.main === main);
            fill(subSel, g ? g.subs : [], selSub, ph);
        };

        fill(mainSel, groups.map(g => g.main), initMain, ph);
        refreshSub(initMain, initSub);

        mainSel.onchange = () => refreshSub(mainSel.value, "");
    }

    /* Save ke time value aur validation */
    function value(mainSel, subSel){
        const category = mainSel.value;
        const subcategory = subSel.value;

        if(!category && !subcategory) return { category: null, subcategory: null };
        if(!category || !subcategory) throw new Error("Main category aur subcategory dono chuniye");

        return { category, subcategory };
    }

    return { load, bind, value };

})();
