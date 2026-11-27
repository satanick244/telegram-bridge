import { test, expect } from '@playwright/test';
import fs from 'node:fs';
test.beforeEach(async({page})=>{const r=await page.request.post('/api/auth/login',{data:{username:'e2e_admin',password:'E2E-local-only-Password9!'}});expect(r.status()).toBe(200)});
const media=JSON.parse(fs.readFileSync(new URL('../src/data/catalog-media.json',import.meta.url)));
async function search(page,q){await page.getByRole('textbox',{name:'搜索商品',exact:true}).fill(q);await page.getByRole('textbox',{name:'搜索商品',exact:true}).press('Enter');}
test('all public and workspace pages render without browser errors',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const route of ['market','shop','factories','sourcing','services','overview','products','inquiries','orders','profit','logistics','documents','suppliers','onboarding','settings']){await page.goto('/#'+route);await expect(page.locator('h1')).toBeVisible();}
 expect(errors).toEqual([]);
});
test('category deep link, search, prices, favorites, comparison and catalog language work',async({page})=>{
 await page.goto('/?category=gongjuyugongchangyihaopin--gongju--diandonggongju#market');await expect(page.locator('.sf-product-card')).toHaveCount(12);await expect(page.locator('.sf-price-pending').first()).toContainText('$');
 await page.getByRole('checkbox',{name:'对比'}).nth(0).check();await page.getByRole('checkbox',{name:'对比'}).nth(1).check();await page.getByRole('button',{name:'比较商品'}).click();await expect(page.getByRole('dialog').locator('thead img')).toHaveCount(2);await page.getByRole('button',{name:'关闭',exact:true}).click();
 await search(page,'20V 无刷充电式电钻');await expect(page.locator('.sf-product-card')).toHaveCount(1);await page.getByRole('button',{name:'收藏 20V 无刷充电式电钻',exact:true}).click();await page.locator('.sf-catalog-heading').getByRole('button',{name:/我的收藏/}).click();await expect(page.locator('.sf-product-card')).toHaveCount(1);
 await page.reload();await expect(page.getByRole('textbox',{name:'搜索商品',exact:true})).toHaveValue('20V 无刷充电式电钻');await page.getByRole('button',{name:'简体中文',exact:true}).click();await expect(page.locator('.sf-product-name')).toContainText('Brushless');
});
test('quote basket persists and submits a sourcing group',async({page})=>{
 await page.goto('/#market');await search(page,'20V 无刷充电式电钻');await page.locator('.sf-product-card').getByRole('button',{name:'加入询价',exact:true}).click();await page.reload();await page.getByRole('button',{name:'询价篮 1',exact:true}).click();let d=page.getByRole('dialog');await expect(d).toContainText('20V 无刷充电式电钻');await d.getByLabel('公司名称 *').fill('Test Africa Supply');await d.getByLabel('联系邮箱 *').fill('test@example.com');await d.getByLabel('规格与交付要求 *').fill('220V, FOB Ningbo, delivery to Lagos, 30 days.');await d.getByRole('checkbox').check();await d.getByRole('button',{name:'提交采购需求'}).click();await expect(page.getByRole('dialog')).toContainText('RFQ-G-');await page.getByRole('button',{name:'查看我的询价'}).click();await expect(page.locator('.inquiry-card').filter({hasText:'Test Africa Supply'})).toContainText('1 件');
});
test('custom sourcing request is saved and a supplier can quote it',async({page})=>{
 await page.goto('/#sourcing');await page.getByLabel('采购商品 / 型号 *').fill('24V industrial water pump');await page.getByLabel('采购数量 *').fill('50');await page.getByLabel('公司名称 *').fill('Custom Buyer Ltd');await page.getByLabel('联系邮箱 *').fill('buyer@example.com');await page.getByLabel('规格与交付要求 *').fill('Need 50 pumps for Kenya. Include packing requirements.');await page.getByRole('checkbox').check();await page.getByRole('button',{name:'提交采购需求'}).click();await page.getByRole('button',{name:'查看我的询价'}).click();const card=page.locator('.inquiry-card').filter({hasText:'Custom Buyer Ltd'});await card.getByRole('button',{name:'立即报价'}).click();await page.getByRole('dialog').getByRole('spinbutton').fill('95');await page.getByRole('button',{name:'确认报价',exact:true}).click();await expect(card).toContainText('已报价');await expect(card.locator('.inquiry-footer')).toContainText('$95 / 件');
});
test('buyer creates a piece-based order and downloads correct-unit invoice',async({page})=>{
 const api=page.request;
 const app=await (await api.post('/api/applications',{data:{company:'Confirmed Test Factory',registration:'91310000E2E0000002',contact:'Test',email:'factory@example.com',location:'浙江',category:'电动工具',capacity:1000}})).json();
 await api.patch('/api/applications/'+app.id,{data:{status:'已通过'}});
 await api.post('/api/products',{data:{name:'可下单测试电钻',en:'Confirmed Test Drill',category:'电动工具',grade:'ORDER-20',spec:'20V',price:42.5,cost:210,stock:100,moq:10,supplierId:app.id,unit:'件',image:'drill',port:'宁波港'}});
 await page.goto('/#market');await search(page,'ORDER-20');await page.getByRole('button',{name:'可下单测试电钻',exact:true}).click();await page.getByRole('button',{name:'创建采购订单',exact:true}).click();const d=page.getByRole('dialog');await d.getByLabel('买方企业名称 *').fill('Tool Order Buyer');await d.getByLabel('联系邮箱 *').fill('order@example.com');await d.getByLabel('目的国家 / 地区 *').selectOption('尼日利亚');await d.getByLabel('采购数量（件）*').fill('20');await d.getByLabel('目的港口 *').fill('Lagos');await expect(d.locator('.order-estimate')).toContainText('$850.00');await d.getByRole('checkbox').check();await d.getByRole('button',{name:'提交采购订单'}).click();await page.getByRole('button',{name:'查看记录'}).click();const row=page.locator('tr').filter({hasText:'Tool Order Buyer'});await expect(row).toContainText('20 件');await row.getByRole('button').first().click();await page.getByRole('button',{name:'更新状态：合同确认'}).click();await expect(page.getByRole('button',{name:'更新状态：生产备货'})).toBeVisible();await page.getByRole('button',{name:'查看贸易单证'}).click();await expect(page.locator('.invoice tbody')).toContainText('20 件');const wait=page.waitForEvent('download');await page.getByRole('button',{name:'导出形式发票草稿'}).click();expect((await wait).suggestedFilename()).toMatch(/\.csv$/);await page.getByRole('button',{name:'关闭',exact:true}).click();await row.getByRole('button').first().click();await page.getByRole('button',{name:'风控工作台',exact:true}).click();await expect(page.getByRole('heading',{name:'钢贸风控',exact:true})).toBeVisible();
});
test('supplier application approval and industrial product listing work',async({page})=>{
 await page.goto('/#onboarding');await page.getByLabel('企业名称 *',{exact:true}).fill('Test Tool Factory');await page.getByLabel('统一社会信用代码 *').fill('91310000E2E0000001');await page.getByLabel('企业所在地 *').fill('浙江');await page.getByLabel('联系人 *',{exact:true}).fill('王经理');await page.getByLabel('企业联系邮箱 *').fill('supplier@example.com');await page.getByLabel('年产能 *').fill('10000');await page.getByLabel('产能单位 *').selectOption('件');await page.getByRole('checkbox').check();await page.getByRole('button',{name:'提交入驻申请'}).click();await page.getByRole('button',{name:'查看记录'}).click();const row=page.locator('tr').filter({hasText:'Test Tool Factory'});await row.getByRole('button',{name:'通过',exact:true}).click();await expect(row).toContainText('已通过');
 await page.goto('/#products');await page.getByRole('button',{name:'发布商品',exact:true}).click();const d=page.getByRole('dialog');await d.getByLabel('商品名称 *',{exact:true}).fill('测试工业电钻');await d.getByLabel('所属供应商 *').selectOption({label:'Test Tool Factory'});await d.getByLabel('商品品类 *').selectOption('电动工具');await expect(d.getByLabel('计量单位 *')).toHaveValue('件');await d.getByLabel('型号 / 牌号 *').fill('TEST-20');await d.getByLabel('产品规格 *').fill('20V');await d.getByLabel('出口单价（USD / 单位）*').fill('49');await d.getByLabel('采购成本（CNY / 单位）*').fill('200');await d.getByLabel('可售库存 *').fill('500');await d.getByLabel('最小起订量 *').fill('10');await d.getByRole('button',{name:'确认发布商品'}).click();await page.getByRole('button',{name:'查看记录'}).click();await expect(page.locator('tr').filter({hasText:'测试工业电钻'})).toContainText('件');
});
test('desktop and mobile layouts fit all routes; category drawer is usable',async({page})=>{
 await page.setViewportSize({width:390,height:844});for(const route of ['market','shop','factories','sourcing','services','overview','products','inquiries','orders','profit','logistics','documents','suppliers','onboarding','settings']){await page.goto('/#'+route);await expect(page.locator('h1')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)}
 await page.goto('/#market');await page.getByRole('button',{name:'全部分类',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:/工具与工厂耗品/}).click();await expect(page.locator('.sf-product-card')).toHaveCount(12);
});
test('catalog photographs and attribution load without external asset requests',async({page})=>{
 const external=[];page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:3001'))external.push(r.url())});await page.goto('/#shop');await expect(page.locator('.sf-product-card').first()).toBeVisible();const srcs=new Set();for(let round=0;round<4;round++){for(const img of await page.locator('.sf-product-visual img').all()){await img.scrollIntoViewIfNeeded();await expect.poll(()=>img.evaluate(i=>i.complete&&i.naturalWidth>100)).toBe(true);srcs.add(await img.getAttribute('src'))}const next=page.getByRole('button',{name:'下一页',exact:true});if(await next.isDisabled())break;await next.click()}expect(srcs.size).toBe(16);await page.getByRole('button',{name:'照片来源与许可',exact:true}).click();await expect(page.locator('.media-credits article')).toHaveCount(Object.keys(media).length);expect(external).toEqual([]);
});

test('selection detail clearly requests confirmation and has no direct checkout',async({page})=>{await page.goto('/#market');await search(page,'20V 无刷充电式电钻');await page.locator('.sf-product-card').getByRole('button',{name:'20V 无刷充电式电钻',exact:true}).click();const d=page.getByRole('dialog');await expect(d).toContainText('$25–$80');await expect(d.getByRole('button',{name:'创建采购订单'})).toHaveCount(0);await d.getByRole('button',{name:'提交采购询价'}).click();await expect(page.getByLabel('采购数量（件）*')).toHaveValue('1');});

test('home categories open a dedicated shop with shareable filters and browser history', async ({ page }) => {
  await page.goto('/#market');
  await expect(page.locator('.sf-hero')).toBeVisible();
  await expect(page.getByRole('region', { name: '热门商品' }).locator('.sf-product-card')).toHaveCount(4);
  await page.locator('.sf-discovery-intro').getByRole('button', { name: '电气与新能源' }).click();
  await expect(page).toHaveURL(/#shop\?category=electrical$/);
  await expect(page.getByRole('heading', { level: 1, name: '电气与新能源' })).toBeVisible();
  await expect(page.locator('.sf-hero')).toHaveCount(0);
  await expect(page.locator('.sf-product-card')).toHaveCount(6);
  await expect(page.locator('.sf-product-visual img').first()).toHaveAttribute('src', /\/(solar|meter)-/);
  await page.reload();
  await expect(page.locator('.sf-product-card')).toHaveCount(6);

  const categories = page.getByRole('complementary', { name: '商品分类' });
  await categories.getByRole('button', { name: /安全防护用品/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: '安全防护用品' })).toBeVisible();
  await expect(page.locator('.sf-product-card')).toHaveCount(6);
  await expect(page.locator('.sf-product-visual img').first()).toHaveAttribute('src', /\/(helmet|gloves)-/);
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: '电气与新能源' })).toBeVisible();
  await page.goBack();
  await expect(page.locator('.sf-hero')).toBeVisible();
  const featured = page.getByRole('region', { name: '热门商品' });
  await expect(featured.locator('.sf-product-card')).toHaveCount(4);
  await featured.getByRole('button', { name: /^查看商品 / }).first().click();
  await expect(page.getByRole('dialog', { name: '商品详情' })).toBeVisible();
  await page.getByRole('button', { name: '关闭', exact: true }).click();
  await featured.getByRole('link', { name: '查看全部商品' }).click();
  await expect(page).toHaveURL(/#shop$/);
  await expect(page.getByRole('heading', { level: 1, name: '商品商城' })).toBeVisible();
});
