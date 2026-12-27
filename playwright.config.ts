import {defineConfig} from '@playwright/test'

const port=Number(process.env.MEOW_QA_PORT||5275)
const url='http://127.0.0.1:'+port+'/'
export default defineConfig({
  testDir:'tests/e2e',
  timeout:60_000,
  expect:{timeout:5000},
  fullyParallel:false,
  workers:2,
  retries:0,
  outputDir:'test-results',
  reporter:[['list'],['json',{outputFile:'test-results/status.json'}]],
  use:{
    baseURL:url, locale:'vi-VN',timezoneId:'Asia/Ho_Chi_Minh',acceptDownloads:true,
    trace:'retain-on-failure',screenshot:'only-on-failure',
    actionTimeout:7_000,navigationTimeout:14_000,hasTouch:true,
    reducedMotion:'reduce',deviceScaleFactor:1,
  },
  projects:[
    {name:'Chrome',use:{browserName:'chromium',channel:'chrome',viewport:{width:360,height:800}}},
    {name:'WebKit',use:{browserName:'webkit',viewport:{width:430,height:932}}},
  ],
  webServer:{
    command:'node tools/serve.mjs',
    env:{MEOW_PORT:String(port)},
    url,timeout:20_000,reuseExistingServer:false,
  },
})
