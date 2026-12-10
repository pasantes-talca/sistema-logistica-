/** Integración aislada: puertos efímeros, backend simulado, ninguna BD ni puerto operativo. */
import assert from "node:assert/strict";
import { createServer, request as httpRequest } from "node:http";
import { once } from "node:events";
import { execFileSync, spawn } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const artifacts = resolve(root, "frontend/test-artifacts/red");
const binary = process.argv[2] || resolve(artifacts, "caddy.exe");
const env = { ...process.env, TALCA_FRONTEND_ROOT: resolve(root, "frontend/dist").replaceAll("\\", "/") };
const listen = async server => { server.listen(0, "127.0.0.1"); await once(server, "listening"); return server.address().port; };
const freePort = async () => { const s = createServer(); const p = await listen(s); await new Promise(r=>s.close(r)); return p; };
const mock = createServer(async (req, res) => {
  const parts=[]; for await (const chunk of req) parts.push(chunk);
  if (req.url.startsWith("/api/descargar/")) {
    res.writeHead(200, {"Content-Type":"application/pdf", "Content-Disposition":"attachment; filename=prueba.pdf"});
    res.end("%PDF-prueba"); return;
  }
  const status = req.url === "/api/auth/usuario/" ? 401 : req.url === "/api/no-existe/" ? 404 : 200;
  res.writeHead(status, {"Content-Type":"application/json", "Set-Cookie":"talca_logistica_sessionid=prueba; HttpOnly; SameSite=Lax; Path=/"});
  res.end(JSON.stringify({url:req.url,method:req.method,headers:req.headers,body:Buffer.concat(parts).toString()}));
});
let child;
try {
  const backendPort=await listen(mock), lanPort=await freePort(), publicPort=await freePort();
  const raw=execFileSync(binary,["adapt","--config",resolve(root,"deploy/Caddyfile"),"--adapter","caddyfile"],{env,encoding:"utf8"});
  // El mismo Caddyfile, limitado a loopback y puertos de prueba para no tocar servicios reales.
  const config = raw.replaceAll("10.242.4.13","127.0.0.1").replaceAll(":8001",`:${lanPort}`).replaceAll(":8002",`:${backendPort}`).replaceAll(":8003",`:${publicPort}`);
  mkdirSync(artifacts,{recursive:true});
  const configPath=resolve(artifacts,"proxy-prueba.json"); writeFileSync(configPath,config);
  child=spawn(binary,["run","--config",configPath],{env,windowsHide:true,stdio:["ignore","ignore","pipe"]});
  let logs=""; child.stderr.on("data",b=>logs+=b.toString());
  let listo=false;
  for(let i=0;i<40;i++) {
    if(child.exitCode!==null) throw new Error(`Caddy no inició: ${logs}`);
    try { const r=await fetch(`http://127.0.0.1:${lanPort}/`); if(r.ok){listo=true;break;} } catch {}
    await new Promise(r=>setTimeout(r,100));
  }
  assert.ok(listo,"El proxy no respondió");
  for(const [port,host,proto] of [[lanPort,`127.0.0.1:${lanPort}`,"http"],[publicPort,"logistica.talca.com.ar","https"]]) {
    const url=`http://127.0.0.1:${port}`;
    const request=async (path,init={})=>{
      const prepared=new Request(url+path,init);
      const body=prepared.body?Buffer.from(await prepared.arrayBuffer()):null;
      return new Promise((resolveResponse,reject)=>{
        const req=httpRequest(url+path,{method:prepared.method,headers:{...Object.fromEntries(prepared.headers),Host:host,...(body?{"Content-Length":body.length}:{})}},async res=>{
          try {const chunks=[];for await(const chunk of res) chunks.push(chunk);
            resolveResponse(new Response(Buffer.concat(chunks),{status:res.statusCode,headers:res.headers}));
          } catch(error) {reject(error);}
        });
        req.on("error",reject);req.end(body);
      });
    };
    const home=await request("/login");
    assert.equal(home.status,200); assert.match(await home.text(),/<html/);
    const deep=await request("/repartos/erp/123/planificacion"); assert.equal(deep.status,200);
    const auth=await request("/api/auth/usuario/"); assert.equal(auth.status,401);
    assert.match(auth.headers.get("content-type"),/application\/json/); assert.match(auth.headers.get("cache-control"),/no-store/);
    const data=await auth.json(); assert.equal(data.url,"/api/auth/usuario/");
    assert.equal(data.headers["x-talca-forwarded-proto"],proto); assert.equal(data.headers.host,host);
    for(const method of ["GET","POST","PUT","PATCH","DELETE"]) {
      const result=await request("/api/prueba/?filtro=uno",{method,headers:{"Content-Type":"application/json","X-CSRFToken":"csrf-prueba","Cookie":"talca_logistica_sessionid=sesion-prueba","X-Talca-Forwarded-Proto":"spoof","X-Forwarded-Proto":"spoof"},...(method==="GET"?{}:{body:'{"prueba":true}'})});
      const d=await result.json(); assert.equal(d.method,method); assert.equal(d.headers["x-talca-forwarded-proto"],proto);
      assert.equal(d.headers["x-csrftoken"],"csrf-prueba"); assert.match(d.headers.cookie,/sesion-prueba/);
      if(method!=="GET") assert.equal(d.body,'{"prueba":true}');
    }
    const form=new FormData();form.set("archivo",new Blob(["planilla-prueba"]),"planilla.xlsx");
    const upload=await request("/api/subir/",{method:"POST",body:form}); const uploaded=await upload.json();
    assert.match(uploaded.headers["content-type"],/multipart\/form-data; boundary=/); assert.match(uploaded.body,/planilla-prueba/);
    const pdf=await request("/api/descargar/pdf/");assert.equal(await pdf.text(),"%PDF-prueba");
    assert.match(pdf.headers.get("content-disposition"),/attachment/);
    assert.equal((await request("/api/no-existe/")).status,404);
    assert.equal((await request("/assets/no-existe.js")).status,404);
    assert.equal((await request("/admin/")).status,404);
    console.log(`OK entrada ${proto}: SPA, API, métodos, CSRF/cookies, carga multipart, descarga y 404 correctos.`);
  }
  const html=readFileSync(resolve(root,"frontend/dist/index.html"),"utf8");
  const js=html.match(/src="([^"]+\.js)"/)[1];
  const bundle=readFileSync(resolve(root,"frontend/dist",js.slice(1)),"utf8");
  assert.ok(!bundle.includes("http://10.242.4.13:8002"));
  assert.ok(!bundle.includes("10.242.4.13"));
  console.log("OK bundle: sin API privada. No se usó ninguna base ni servicio operativo.");
} finally {
  if(child && child.exitCode===null) {const end=once(child,"exit"); child.kill(); await end;}
  await new Promise(r=>mock.close(r));
}
