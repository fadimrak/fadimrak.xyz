import{e as o,d as m}from"./engine-CZCiGsaJ.js";import{recognize as p}from"./ocr-CCJ-njPy.js";async function x(t,a,u,n,e){const r=await o(await m(t,a),"bmp",1);e?.(10);const c=await p(r,n?.ocrLanguage??"eng",i=>e?.(Math.round(10+i*85)));return e?.(100),new Blob([g(c)],{type:"text/plain;charset=utf-8"})}function g(t){return t.replace(/[ \t]+$/gm,"").replace(/\n{3,}/g,`

`).trim()+`
`}export{x as imageToText,g as tidy};
