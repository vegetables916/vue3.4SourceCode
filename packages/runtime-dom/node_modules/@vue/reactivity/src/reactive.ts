import { isObject } from "@vue/shared";
import { mutableHandlers } from "./baseHandler";
import { ReactiveFlags } from "./constants";

//用于记录我们的 代理后的结果，可以复用，同一个对象代理多次还是同一个
const reactiveMap = new WeakMap();

export function reactive(target) {
    return createReactiveObject(target);
}

export function toReactive(value){
    return isObject(value)?reactive(value):value
}

function createReactiveObject(target){
    if (!isObject(target)) {
        return;
    }

    if(target[ReactiveFlags.IS_REACTIVE]){
        return target;
    }

    //取缓存，如果有直接返回
    const exitsProxy = reactiveMap.get(target);
    if(exitsProxy){
        return exitsProxy;
    }
    let proxy = new Proxy(target,mutableHandlers);
    //根据对象缓存 代理后的结果
    reactiveMap.set(target,proxy)
    return proxy;
}

export function isReactive(value){
    return value && value[ReactiveFlags.IS_REACTIVE]
}