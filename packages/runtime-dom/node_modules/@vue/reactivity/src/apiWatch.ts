import { isFunction, isObject } from "@vue/shared"
import { ReactiveEffect } from "./effect"
import { isReactive } from "./reactive"
import { isRef,ref } from "./ref"

export function watch(source,cb,options = {} as any){
    //watchEffect也是基于doWatch实现的
    return doWatch(source,cb,options)
}

export function watchEffect(source,options={}){
    //没有cb就是watchEffect
    return doWatch(source, null, options as any)
}

//控制depth以及当前遍历到了哪一层
function traverse(source,depth,currentDepth=0,seen = new Set()){
    if(!isObject(source)){
        return source
    }
    if(depth){
        if (currentDepth >= depth){
            return source
        }
        currentDepth++  //根据deep 属性来看是否是深度
    }
    if(seen.has(source)){
        return source
    }
    seen.add(source) // 记录已遍历的对象

    for(let key in source){
        traverse(source[key],depth,currentDepth,seen)
    }
    return source   //遍历就会触发每个属性的get
}

function doWatch(source, cb, {deep,immediate}){
    //source?->getter
    const reactiveGetter = (source)=>traverse(source,deep===false?1:undefined)
    //产生一个reactiveEffect来使用的getter，需要对这个对象进行取值操作，会关联当前的reactiveEffect
    let getter
    if(isReactive(source)){
        getter = ()=>reactiveGetter(source)
    }else if(isRef(source)){
        getter = ()=> source.value
    }else if(isFunction(source)){
        getter = source
    }

    let oldValue

    let clean;
    const onCleanup = (fn) => {
        clean = () => {
            fn();
            clean = undefined;
        }
    }

    const job=()=>{
        if(cb){
            const newValue = effect.run()

            if(clean){
                clean();
            }

            cb(newValue, oldValue, onCleanup)
            oldValue = newValue
        }else{
            effect.run()
        }
    }

    const effect = new ReactiveEffect(getter,job)
    if(cb){
        if (immediate) {
            job()
        } else {
            oldValue = effect.run()
        }
    }else{
        //watchEffect
        effect.run()
    }

    const unwatch = () => {
        effect.stop();
        if (clean) clean();
    }
    
    return unwatch;
}