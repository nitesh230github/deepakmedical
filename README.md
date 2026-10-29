# Deepak Medical Agency
Deepak Medical Agency online store


Poori site ek nazar me
Customer  →  Vercel (aapki site)  →  Supabase (products ka data)
                                  →  images (GitHub ya Cloudinary)
Owner     →  /owner/ panel        →  Supabase me badlaav  →  site par turant
                                  →  /api/rebuild  →  GitHub workflow  →  /medicine/ pages dobara bante hain
Root folder (site ki main files)
File	Simple kaam
index.html	Homepage ka dhaancha: header, search, category buttons, footer, Google ke liye SEO tags. Neeche supabase.js aur script.js load karta hai.
script.js	Homepage ka dimaag: product cards dikhana, search, category filter, neeche scroll par aur products, cart, WhatsApp order, image zoom. Order ka backup Google Sheet me bhi bhejta hai.
supabase.js	Homepage ke liye Supabase se products laata hai. Jinke /medicine/ page ban chuke unpar link lagata hai. Supabase na chale to products.json se kaam chalata hai.
product.js	Sirf /medicine/... product pages par chalti hai: Add to Cart, image gallery/zoom, Share, aur live price/stock Supabase se.
style.css	Homepage ka design (rang, card, header). Product pages bhi isi ko use karte hain.
product.css	Product pages ka alag design (ye file maine dekhi nahi, build script isse load karti hai).
products.json	Backup copy products ki. Rebuild apne aap likhti hai. Haath se mat badlo.
built-pages.json	List ki kin products ke page bane hain. Isse homepage 404 wale link nahi lagata. Apne aap banti hai.
sitemap.xml	Google ke liye saare pages ki list. Apne aap banti hai.
README.md, favicon-192.png	Repo ka parichay, aur browser tab ka chhota icon.
Folders
Folder	Isme kya hai
medicine/	Har product ka alag page (medicine/almox-250-cap/index.html). Google me search ke liye. Sab apne aap bante hain, haath se kabhi edit mat karna (agli rebuild me mit jayenge).
images/	Purani product images. website_images/ me logo aur slider, social/ me Facebook/Instagram icons (ye dono optimize script nahi chhuti).
owner/index.html	Owner aur staff ka panel: login, products, batch-wise stock, Marg import, website details aur image upload, invoice match.
api/rebuild.js	Ek chhota Vercel function. Owner panel jab “pages update karo” dabata hai, ye GitHub ko bolta hai ki pages dobara banao. Sirf owner chala sakta hai. Token yahan nahi, Vercel ke secret me hai.
.github/workflows/ (GitHub ke automatic kaam)
File	Kaam	Kab chalti hai
rebuild-pages.yml	Supabase ka data lekar medicine/ pages, sitemap.xml, products.json, built-pages.json banati hai	Owner panel se, har 15 minute me, ya haath se
optimize-images.yml	images/ ki badi photos chhoti karti hai	Sirf haath se (pehle dry-run)
excel-to-json.yml	Purana raasta: Excel se products.json banana	Ab sirf haath se (zarurat nahi)
4th file	Mujhe nahi dikhi	Naam bata do
scripts/ (upar wale workflows inhe chalate hain)
File	Kaam
build_product_pages.py	Asli factory: Supabase se products lekar har product ka page, sitemap aur built-pages.json banati hai. Product page ka layout isi me likha hai.
optimize_images.py	Images ko 1000px tak chhota karke size kam karti hai (naam wahi rehta hai).
updated_data_excel_to_json.py	Purani Excel → JSON script. Ab zarurat nahi.
4th file	Mujhe nahi dikhi
Jo repo ke bahar hai (par poori site ka hissa)
Kahan	Kaam
Supabase	Asli database: products, batches, stock, staff/owner login. Marg import yahin save hota hai.
Cloudinary	Owner panel se upload hui nayi images.
Vercel	Site ko host karta hai. GITHUB_TOKEN yahin secret me hai.
Google Apps Script	Orders ka Google Sheet backup (script.js me SHEET_URL).
SQL files	marg-inventory.sql, staff-access.sql wagairah sirf Supabase me ek baar chalani thi. Repo me rakhna zaroori nahi, par ek folder me notes ki tarah rakh lo.
Kaunsi file kab chhedni hai
Kaam	Kahan badlo
Homepage ka design / rang	style.css
Cart, search, WhatsApp message	script.js
Product page ka layout	scripts/build_product_pages.py
Product page ka rang	product.css
Dukaan ka phone / naam	index.html, script.js (CONFIG), build_product_pages.py (upar SETTINGS)
Product, price, stock, images	Code me nahi: owner panel se
medicine/, sitemap.xml, products.json, built-pages.json	Kabhi nahi: ye machine banati hai
