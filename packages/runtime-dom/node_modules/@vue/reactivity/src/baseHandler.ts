import { isObject } from "@vue/shared";
import { track, trigger } from "./reactiveEffect";
import { reactive } from "./reactive";
import { ReactiveFlags } from "./constants";


export const mutableHandlers: ProxyHandler<any> = {
    get(target,key,recevier){
        if(key === ReactiveFlags.IS_REACTIVE){
            return true;
        }
        track(target,key);  //收集这个对象上的这个属性，和effect关联在一起
        // console.log(activeEffect,key)

        // target[key]导致this指向target，recevier[key]导致无限循环，所以用Reflect.get
        let res = Reflect.get(target, key, recevier);
        if(isObject(res)){//当取的值是对象时，我需要对这个对象再进行代理
            return reactive(res)
        }
        return res;
    },
    set(target, key, value, recevier){

        let oldValue = target[key]

        let result = Reflect.set(target, key, value, recevier)
        if(oldValue !== value){
            //需要触发页面更新
            trigger(target, key, value, oldValue)
        }
        return result
    }
}