import { defineOptions } from "vue";
import { activeEffect, triggerEffects } from "./effect";
import { trackEffect } from "./effect";
const targetMap = new WeakMap();//存放依赖收集的关系

export const createDep = (cleanup,key)=>{
    const dep = new Map() as any
    dep.cleanup = cleanup
    dep.name = key
    return dep
} 
export function track(target,key){
    if(activeEffect) {
        let depsMap = targetMap.get(target);
        if(!depsMap) {
            targetMap.set(target,(depsMap = new Map()));
        }

        let dep = depsMap.get(key)

        if(!dep) {
            depsMap.set(
                key,
                dep = createDep(() => depsMap.delete(key),key)
            )
        }
        trackEffect(activeEffect,dep);//将当前的effect放入到dep（映射表）中，后续可以根据值的变化触发此dep中存放的effect
        // console.log(targetMap);
    }
}

export function trigger(target,key,newValue,oldValue){
    const depsMap = targetMap.get(target)
    if(!depsMap){
        return 
    }
    let dep = depsMap.get(key)
    if(dep) {
        triggerEffects(dep)
        // debugger
    }
}