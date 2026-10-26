/* =========================================================
   DEEPAK MEDICAL AGENCY - supabase.js
   ---------------------------------------------------------
   Ye file products ko Supabase se laati hai (script.js se pehle load hoti hai).
   Supabase na chale to apne aap purani products.json se kaam chalata hai,
   isliye customer ko kabhi blank page nahi dikhega.

   FILE MAP (upar se neeche):
     1. CONFIG            - Supabase ki settings (URL, key, timeout)
     2. HELPERS           - timeout wala fetch
     3. MAPPER            - Supabase row -> wahi format jo script.js samajhta hai
     4. LOAD (Supabase)   - saare products (1000-1000 ke batch me)
     5. LOAD (backup)     - products.json
     6. loadProducts()    - script.js yahi function bulata hai

   NOTE: Yahan sirf PUBLISHABLE key hai. Ye public hoti hai, website me rakhna safe hai.
         Wholesale / batch wala data alag private table me hai, ye key use padh hi nahi sakti.
         Kabhi bhi "secret" ya "service_role" key is file me mat daalna.
========================================================= */


/* =========================================================
   1. CONFIG
========================================================= */

const SUPABASE_CONFIG = {

    URL: "https://isfjyivnypvfyaxoupvr.supabase.co",

    PUBLISHABLE_KEY: "sb_publishable_Nu5xwGM8sQEvb7up33N9lw_5yQOx7M-",

    TABLE: "products",

    // Sirf wahi columns jo website ko chahiye (kam data = tez site + kam bandwidth).
    // description/created_at ki zarurat nahi hoti, created_at sirf "naya product" pehchanne ke liye hai.
    COLUMNS: "id,name,company,price,category,packing,salt_content,uses," +
             "bestseller,in_stock,discount,scheme,rx,images,slug,created_at",

    // Supabase ek baar me max 1000 rows deta hai, isliye 1000-1000 ke batch me mangte hain
    BATCH_SIZE: 1000,

    // Itni der (ms) me jawab na aaye to backup (products.json) use hoga
    TIMEOUT_MS: 8000,

    // Abhi-abhi add hue product ka /medicine/ page 1-2 minute baad banta hai.
    // Tab tak uska link nahi lagate (404 se bachne ke liye). Itne ms ke baad link lag jaata hai.
    NEW_PRODUCT_NO_PAGE_MS: 15 * 60 * 1000,

    // Backup file
    FALLBACK_JSON: "products.json"
};


/* =========================================================
   2. HELPERS
========================================================= */

/* fetch(), lekin tay time me jawab na aaye to cancel (website atke nahi) */
async function fetchWithTimeout(url, options = {}, timeoutMs = SUPABASE_CONFIG.TIMEOUT_MS){

    const controller = new AbortController();

    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try{

        return await fetch(url, { ...options, signal: controller.signal });

    }finally{

        clearTimeout(timer);

    }

}


/* =========================================================
   3. MAPPER
   Supabase ke column naam (salt_content, in_stock) ko wahi naam do
   jo script.js pehle se padhta hai (saltContent, inStock).
   Isse script.js ka baaki code ko chhuna nahi padta.
========================================================= */

function mapRowToProduct(row){

    const images = Array.isArray(row.images) ? row.images.filter(Boolean) : [];

    // Naya product? (abhi uska /medicine/ page nahi bana hoga)
    const ageMs = Date.now() - new Date(row.created_at).getTime();

    const hasPage = row.slug && !(ageMs >= 0 && ageMs < SUPABASE_CONFIG.NEW_PRODUCT_NO_PAGE_MS);

    return {
        id:          row.id,
        name:        row.name,
        company:     row.company,
        price:       Number(row.price),
        category:    row.category,
        packing:     row.packing,
        saltContent: row.salt_content,
        uses:        row.uses,
        bestseller:  row.bestseller === true,
        inStock:     row.in_stock !== false,
        discount:    row.discount,
        scheme:      row.scheme,
        rx:          row.rx === true,
        images:      images,
        image:       images[0] || "",
        slug:        row.slug,
        url:         hasPage ? `/medicine/${row.slug}/` : null    // null = product page link nahi (image zoom chalega)
    };

}


/* =========================================================
   4. LOAD FROM SUPABASE
========================================================= */

async function loadFromSupabase(){

    const all = [];

    for(let offset = 0; ; offset += SUPABASE_CONFIG.BATCH_SIZE){

        const url = `${SUPABASE_CONFIG.URL}/rest/v1/${SUPABASE_CONFIG.TABLE}` +
                    `?select=${SUPABASE_CONFIG.COLUMNS}` +
                    `&order=id.asc` +
                    `&limit=${SUPABASE_CONFIG.BATCH_SIZE}&offset=${offset}`;

        const response = await fetchWithTimeout(url, {
            headers: { apikey: SUPABASE_CONFIG.PUBLISHABLE_KEY }
        });

        if(!response.ok) throw new Error("Supabase HTTP " + response.status);

        const rows = await response.json();

        if(!Array.isArray(rows)) throw new Error("Supabase se galat jawab aaya");

        all.push(...rows);

        // Is batch me 1000 se kam aaye matlab aakhri batch tha
        if(rows.length < SUPABASE_CONFIG.BATCH_SIZE) break;

    }

    // Table khaali aaye to ise galti maano (warna customer ko blank site dikhti)
    if(all.length === 0) throw new Error("Supabase me koi product nahi mila");

    return all.map(mapRowToProduct);

}


/* =========================================================
   5. LOAD FROM BACKUP (products.json)
========================================================= */

async function loadFromJson(){

    const response = await fetch(SUPABASE_CONFIG.FALLBACK_JSON);

    if(!response.ok) throw new Error("HTTP " + response.status);

    return response.json();

}


/* =========================================================
   6. loadProducts() - script.js yahi bulata hai
   Pehle Supabase, na chale to products.json.
========================================================= */

async function loadProducts(){

    try{

        return await loadFromSupabase();

    }catch(error){

        console.warn("Supabase se load nahi hua, backup products.json use ho raha hai:", error);

        return loadFromJson();

    }

}
