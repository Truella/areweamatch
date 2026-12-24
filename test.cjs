const {chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
const a=await browser.newPage({viewport:{width:390,height:844}}),b=await browser.newPage()
await a.goto('http://127.0.0.1:3010/classic.html')
console.log(await a.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight]))
for(const page of [a,b]){
page.setDefaultTimeout(5000)
if(page===b)await b.goto(await a.locator('input').inputValue())
await page.click('.primary')
for(let i=0;i<10;i++)await page.locator('.choice').nth(page===b&&i<3?1:0).click()
}
for(const p of [b,a])console.log(await p.locator('h2').filter({hasText:'70%'}).innerText())
}finally{await browser.close()}})()
