//这个文件会帮我们打包packages下的模块，最终打包出js文件

//node dev.js  （要打包的名字 -f 打包的格式）  ===  argv.slice(2)


import minimist from "minimist";
import {resolve,dirname} from "path"
import { fileURLToPath } from "url";
import { createRequire } from "module";
import esbuild from "esbuild";

//node中的命令参数通过process来获取process.argv
const args = minimist(process.argv.slice(2));
const _filename = fileURLToPath(import.meta.url);
const _dirname = dirname(_filename);
const require = createRequire(import.meta.url);
const target = args._[0] || "reactivity";//打包哪个项目
const format = args.f || "iife";//打包后的模块规范
console.log(target,format);

//node中esm模块没有 _dirname

console.log(_filename,_dirname,require)

//入口文件
const entry = resolve(_dirname,`../packages/${target}/src/index.ts`);
const pkg = require(`../packages/${target}/package.json`);


//根据需要打包
esbuild.context({
    entryPoints: [entry],
    outfile:resolve(_dirname,`../packages/${target}/dist/${target}.js`),
    bundle: true,//会将自己和依赖打包在一起
    platform: "browser",//打包后给浏览器用
    sourcemap: true,//可以调试源码
    format,
    globalName: pkg.buildOptions?.name
})
.then((ctx) => {
    console.log("start dev");
    return ctx.watch();//监控入口文件持续进行打包
})