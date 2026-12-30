import { createClient } from "npm:@supabase/supabase-js@2";
// Invita por correo a un usuario. Solo pueden usarla los administradores de AIP.
const ORIGEN = "https://xggil.github.io";
const cab = { "Access-Control-Allow-Origin": ORIGEN, "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Content-Type": "application/json" };
const r = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: cab });
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cab });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const { data: { user } } = await sb.auth.getUser((req.headers.get("Authorization") ?? "").replace("Bearer ", ""));
    if (!user?.email) return r({ error: "Vuelve a entrar en AIP." }, 401);
    const { data: yo } = await sb.from("usuarios").select("rol").eq("email", user.email.toLowerCase()).maybeSingle();
    if (yo?.rol !== "admin") return r({ error: "Solo un administrador puede invitar." }, 403);
    const email = String((await req.json()).email ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return r({ error: "Ese correo no es válido." }, 400);
    const { data: ya } = await sb.from("usuarios").select("email").eq("email", email).maybeSingle();
    if (ya) return r({ error: "Ese correo ya tiene acceso a AIP." }, 409);
    const { error } = await sb.auth.admin.inviteUserByEmail(email, { redirectTo: ORIGEN + "/aip/" });
    const existe = !!error && /already|registered|exists/i.test(error.message);
    if (error && !existe) return r({ error: /rate/i.test(error.message) ? "Se ha llegado al límite de correos por hora. Inténtalo dentro de una hora." : "No se ha podido enviar la invitación: " + error.message }, 400);
    const { error: e2 } = await sb.from("usuarios").insert({ email, rol: "lector", invitado: new Date().toISOString() });
    if (e2) return r({ error: "No se ha podido dar el acceso." }, 500);
    return r({ mensaje: existe ? `${email} ya tenía cuenta: puede entrar con su contraseña.` : `Invitación enviada a ${email}.` });
  } catch { return r({ error: "No se ha podido enviar la invitación." }, 500); }
});
