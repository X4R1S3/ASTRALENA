/**
 * ============================================================
 *  ASTRALENA
 *  Built by X4R1S3 INNOVATIONS
 * ============================================================
 *  Project Name    : ASTRALENA
 *  Developer       : X4R1S3
 *  Copyright       : © 2026 X4R1S3 INNOVATIONS. All Rights Reserved.
 *
 *  NOTICE:
 *  This project is officially registered under X4R1S3 INNOVATIONS.
 *  Unauthorized copying, cloning, modification, redistribution,
 *  or commercial use of this source code, in whole or in part,
 *  is strictly prohibited without prior written permission
 *  from the developer.
 *
 *  By accessing or using this project, you agree to respect
 *  the intellectual property rights of X4R1S3 INNOVATIONS.
 * ============================================================
 */

const { loadDB, saveDB, getUser } = require('./economyEngine');
const fs = require('fs-extra');
const path = require('path');
const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..');

const DB = path.join(PROJECT_ROOT, 'database/gta-features.json');
const CATALOG = {
  vehicles: { bicycle: 500, lowrider: 12000, infernus: 90000, hunter: 250000, hydra: 500000 },
  properties: { safehouse: 100000, mansion: 500000, casino: 1500000 },
  businesses: { taxi: 50000, ammu: 150000, nightclub: 500000, cartel: 2000000 },
};
const read=()=>{try{return JSON.parse(fs.readFileSync(DB,'utf8'));}catch{return {};}};
const user=(jid)=>{const db=read();const u=db[jid] ||= {vehicles:[],properties:[],businesses:[],skills:{driving:1,shooting:1,stamina:1},heat:0,collectibles:0};u.vehicles ||= [];u.properties ||= [];u.businesses ||= [];u.skills ||= {driving:1,shooting:1,stamina:1};return {db,u};};
function buy(jid,type,item){const {db,u}=user(jid);const price=CATALOG[type]?.[item];if(!price)return {ok:false,message:'Unknown item.'};const edb=loadDB(),e=getUser(edb,jid);if(e.wallet<price)return {ok:false,message:`You need ${price.toLocaleString()} astralena.`};if(u[type].includes(item))return {ok:false,message:'You already own it.'};e.wallet-=price;e.stats.spent=(e.stats.spent||0)+price;u[type].push(item);saveDB(edb);fs.ensureDirSync(path.dirname(DB));fs.writeFileSync(DB,JSON.stringify(db,null,2));return {ok:true,price};}
function save(jid,u,db){db[jid]=u;fs.ensureDirSync(path.dirname(DB));fs.writeFileSync(DB,JSON.stringify(db,null,2));}
function action(jid,key){const {db,u}=user(jid);const now=Date.now(),last=u.cooldowns?.[key]||0;if(now-last<30000)return {ok:false,message:'Wait 30 seconds before trying again.'};u.cooldowns ||= {};u.cooldowns[key]=now;save(jid,u,db);return {ok:true,u};}
module.exports={CATALOG,user,buy,action,save};
