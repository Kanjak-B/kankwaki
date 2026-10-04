import assert from 'node:assert/strict';
const base='http://localhost:3000';
let response=await fetch(base);assert.equal(response.status,200);assert.ok((await response.text()).includes('Kankwaki'));
response=await fetch(base+'/admin/members',{redirect:'manual'});assert.ok([303,307].includes(response.status));assert.ok(response.headers.get('location').includes('/admin/login'));
response=await fetch(base+'/api/cron/generate');assert.equal(response.status,401);
response=await fetch(base+'/manifest.webmanifest');assert.equal(response.status,200);const manifest=await response.json();assert.equal(manifest.display,'standalone');
for(const icon of manifest.icons){response=await fetch(base+icon.src);assert.equal(response.status,200);assert.ok(response.headers.get('content-type').includes('image/png'));}
response=await fetch(base+'/admin/login');const html=await response.text();const id=html.match(/name="(\$ACTION_ID_[^"]+)"/);assert.ok(id,'Formulaire de connexion serveur disponible');
const form=new FormData();form.set(id[1],'');form.set('username',process.env.ADMIN_USERNAME);form.set('password',process.env.ADMIN_PASSWORD);
response=await fetch(base+'/admin/login',{method:'POST',headers:{Origin:base},body:form,redirect:'manual'});assert.equal(response.status,303);const setCookie=response.headers.get('set-cookie');assert.ok(setCookie.includes('HttpOnly'));assert.ok(setCookie.includes('SameSite=strict'));const cookie=setCookie.split(';')[0];
for(const page of ['members','tasks','settings','planning']){response=await fetch(base+'/admin/'+page,{headers:{Cookie:cookie}});assert.equal(response.status,200);assert.ok((await response.text()).includes('ESPACE ADMINISTRATEUR'));}
console.log('OK : accueil, redirection admin, connexion, cookie sécurisé, quatre écrans admin, cron protégé, manifest et icônes PNG.');
