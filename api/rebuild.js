/* =========================================================
   api/rebuild.js  (Vercel serverless function)
   ---------------------------------------------------------
   Owner page "website update karo" dabata hai (ya product save karta hai) to ye function
   GitHub ka workflow "Rebuild product pages from Supabase" chala deta hai.
   Workflow /medicine/ pages, sitemap.xml, products.json aur built-pages.json dobara banata hai.

   Kyun alag function? GitHub ka token SECRET hota hai, use browser me nahi rakh sakte.
   Token sirf Vercel ke "Environment Variables" me rehta hai (GITHUB_TOKEN).

   Safety:
     - Sirf LOGGED-IN OWNER (admin) chala sakta hai. Staff, customer ya bina login wale ko 403/401.
       (Check Supabase ke apne my_role() function se hota hai, user ke apne token se.)
     - GitHub token ko sirf "Actions: Read and write" ki permission deni hai: wo code nahi badal sakta,
       sirf workflow chala sakta hai.
========================================================= */

const SUPABASE_URL = "https://isfjyivnypvfyaxoupvr.supabase.co";
const SUPABASE_KEY = "sb_publishable_Nu5xwGM8sQEvb7up33N9lw_5yQOx7M-";   // public key, yahan rakhna safe hai

const REPO = "nitesh230github/deepakmedical";
const WORKFLOW_FILE = "rebuild-pages.yml";
const BRANCH = "main";

module.exports = async (req, res) => {
    if (req.method !== "POST") {
        return res.status(405).json({ error: "Sirf POST chalta hai" });
    }

    // 1) Login hai?
    const auth = req.headers.authorization || "";
    if (!auth.startsWith("Bearer ")) {
        return res.status(401).json({ error: "Login chahiye" });
    }

    // 2) Owner (admin) hai? Database se poochte hain, user ke apne token ke saath
    let role = null;
    try {
        const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/my_role`, {
            method: "POST",
            headers: { apikey: SUPABASE_KEY, Authorization: auth, "Content-Type": "application/json" },
            body: "{}"
        });
        if (r.ok) role = await r.json();
    } catch (e) {
        return res.status(502).json({ error: "Supabase se jawab nahi aaya" });
    }
    if (role !== "admin") {
        return res.status(403).json({ error: "Sirf owner chala sakta hai" });
    }

    // 3) GitHub workflow chalao
    const token = process.env.GITHUB_TOKEN;
    if (!token) {
        return res.status(500).json({ error: "GITHUB_TOKEN set nahi hai (Vercel Environment Variables me daalo)" });
    }

    try {
        const g = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW_FILE}/dispatches`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${token}`,
                Accept: "application/vnd.github+json",
                "X-GitHub-Api-Version": "2022-11-28",
                "Content-Type": "application/json",
                "User-Agent": "deepakmedical-owner-panel"
            },
            body: JSON.stringify({ ref: BRANCH })
        });
        if (g.status === 204) {
            return res.status(200).json({ ok: true });
        }
        return res.status(502).json({ error: "GitHub ne mana kiya (code " + g.status + "). Token ya permission check karo." });
    } catch (e) {
        return res.status(502).json({ error: "GitHub tak pahunch nahi paaye" });
    }
};
