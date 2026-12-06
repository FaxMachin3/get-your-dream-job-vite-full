import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../dist/model/user.js';
import router from '../dist/routes/api/user.js';
import { profileFields } from '../dist/security/profile.js';

let server, base, captured, saved;
process.env.JWT_SECRET = 'test-only-signing-key-not-a-deployment-secret';
const token = jwt.sign({user:{id:'507f1f77bcf86cd799439011',type:'CANDIDATE'}}, process.env.JWT_SECRET);
before(async () => {
  User.findOne = async () => null;
  User.findByIdAndUpdate = (id, update, options) => {
    captured = { id, update, options };
    return { select: async () => ({ _id:id, ...update.$set, password:'must-never-leak' }) };
  };
  User.prototype.save = async function () { saved = this.toObject(); return this; };
  const app = express(); app.use(express.json()); app.use('/user', router);
  server = await new Promise(resolve => { const s=app.listen(0,'127.0.0.1',()=>resolve(s)); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise(resolve => server.close(resolve)));
const request = (path, body, auth=true) => fetch(base+path, {
  method:path==='/user'?'POST':'PUT', headers:{'content-type':'application/json',...(auth?{'x-auth-token':token}:{})},body:JSON.stringify(body)
});
test('profile update ignores role, application history, operators and arbitrary fields', async () => {
  const response = await request('/user/update', {
    name:'A User',email:'a@example.com',isAdmin:true,
    $set:{'userDetails.type':'ADMIN'},
    userDetails:{type:'RECRUITER',appliedTo:['forged'],location:'Pune',skills:['TypeScript']}
  });
  assert.equal(response.status,200);
  assert.deepEqual(captured.update,{$set:{name:'A User',email:'a@example.com','userDetails.location':'Pune','userDetails.skills':['TypeScript']}});
  assert.equal(captured.options.runValidators,true);
  assert.equal(captured.options.new,true);
  assert.equal(Object.hasOwn(await response.json(),'password'),false);
});
test('malformed nested profile is rejected without a database update', async () => {
  captured = null;
  const response=await request('/user/update',{name:'A User',email:'a@example.com',userDetails:{skills:[{$gt:''}]}});
  assert.equal(response.status,400);assert.equal(captured,null);
});
test('profile update requires authentication', async () => {
  assert.equal((await request('/user/update',{name:'A User',email:'a@example.com'},false)).status,401);
});
test('registration cannot create ADMIN or inject application history', async () => {
  saved=null;
  const response=await request('/user',{name:'A User',email:'a@example.com',password:'long-enough-password',userDetails:{type:'ADMIN'}});
  assert.equal(response.status,400);assert.equal(saved,null);
  const allowed=profileFields({type:'CANDIDATE',appliedTo:['forged'],location:'Pune'},true);
  assert.deepEqual(allowed,{location:'Pune',type:'CANDIDATE',appliedTo:[]});
});
test('password selection is disabled by default', () => {
  assert.equal(User.schema.path('password').options.select,false);
});
test('password changes are hashed and never serialized', async () => {
  const response=await request('/user/update',{name:'A User',email:'a@example.com',password:'a-replacement-password'});
  assert.equal(response.status,200);
  assert.match(captured.update.$set.password,/^\$2[aby]\$/);
  assert.equal(Object.hasOwn(await response.json(),'password'),false);
});
