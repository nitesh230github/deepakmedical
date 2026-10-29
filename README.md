# 
Deepak Medical Agency online store


## Poori site ek nazar me

# 🚀 Deepak Medical Agency

Deepak Medical Agency online store

Customer  →  Vercel (aapki site)  →  Supabase (products ka data)
                                  →  images (GitHub ya Cloudinary)
Owner     →  /owner/ panel        →  Supabase me badlaav  →  site par turant
                                  →  /api/rebuild  →  GitHub workflow  →  /medicine/ pages dobara bante hain
---

## 📌 Root folder
- ** index.html :** Homepage ka dhaancha: header, search, category buttons, footer, Google ke liye SEO tags. Neeche supabase.js aur script.js load karta hai.
- **script.js:** Homepage ka dimaag: product cards dikhana, search, category filter, neeche scroll par aur products, cart, WhatsApp order, image zoom. Order ka backup Google Sheet me bhi bhejta hai.
- **superbase.js:** Homepage ke liye Supabase se products laata hai. Jinke /medicine/ page ban chuke unpar link lagata hai. Supabase na chale to products.json se kaam chalata hai.
- **product.js:** Sirf /medicine/... product pages par chalti hai: Add to Cart, image gallery/zoom, Share, aur live price/stock Supabase se.
- **style.css:** Homepage ka design (rang, card, header). Product pages bhi isi ko use karte hain.
- **product.css:** Product pages ka alag design (ye file maine dekhi nahi, build script isse load karti hai).
- **product.json:** Backup copy products ki. Rebuild apne aap likhti hai. Haath se mat badlo.
- - **built-ages.json:** List ki kin products ke page bane hain. Isse homepage 404 wale link nahi lagata. Apne aap banti hai.
- **sitemap.xml:** Google ke liye saare pages ki list. Apne aap banti hai.
- **favicon-192.png:** aur browser tab ka chhota icon.

Folders
- **medicine/:** Har product ka alag page (medicine/almox-250-cap/index.html). Google me search ke liye. Sab apne aap bante hain, haath se kabhi edit mat karna (agli rebuild me mit jayenge).
- **images/:** Purani product images. website_images/ me logo aur slider, social/ me Facebook/Instagram icons (ye dono optimize script nahi chhuti).
- **owner/index.html:** Owner aur staff ka panel: login, products, batch-wise stock, Marg import, website details aur image upload, invoice match.
- **api/rebuild.js:** Ek chhota Vercel function. Owner panel jab “pages update karo” dabata hai, ye GitHub ko bolta hai ki pages dobara banao. Sirf owner chala sakta hai. Token yahan nahi, Vercel ke secret me hai.

scripts/
- **build_product_pages.py:** Asli factory: Supabase se products lekar har product ka page, sitemap aur built-pages.json banati hai. Product page ka layout isi me likha hai.
- **optimize_images.py:** Images ko 1000px tak chhota karke size kam karti hai (naam wahi rehta hai).
- **updated_data_excel-to-json.py:** Purani Excel → JSON script. Ab zarurat nahi.


Workflows/
- **rebuild-pages.yml:** Supabase ka data lekar medicine/ pages, sitemap.xml, products.json, built-pages.json banati hai : Owner panel se, har 15 minute me, ya haath se
- **optimize-images.yml:** images/ ki badi photos chhoti karti hai : Sirf haath se (pehle dry-run)
- **excel-to-json.yml:** Purana raasta: Excel se products.json banana : Ab sirf haath se (zarurat nahi)



Used Tools
- **Superbase:** Asli database: products, batches, stock, staff/owner login. Marg import yahin save hota hai.
- **Cloudinary:** Owner panel se upload hui nayi images.
- **Vercel:** Site ko host karta hai. GITHUB_TOKEN yahin secret me hai.
- **Google Apps Script** Orders ka Google Sheet backup (script.js me SHEET_URL).
- **SQL Files** marg-inventory.sql, staff-access.sql wagairah sirf Supabase me ek baar chalani thi. Repo me rakhna zaroori nahi, par ek folder me notes ki tarah rakh lo.


---


