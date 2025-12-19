import { isFunction } from "@vue/shared";
import { ReactiveEffect } from "./effect";
import { track, trigger } from "./reactiveEffect";
import { trackRefValue, triggerRefValue } from "./ref";

class ComputedRefImpl{
    public _value
    public effect
    public dep
    constructor(getter,public setter){
        
        //我们需要创建一个effect来管理当前计算属性的dirty属性
        this.effect = new ReactiveEffect(
            ()=>getter(this._value),
            ()=>{
            //计算属性依赖的值变化了，我们应该触发effect渲染
            triggerRefValue(this)   //依赖的属性变化后需要触发重新渲染，还需将dirty变为脏值
        })
    }
    get value(){
        // debugger
        //这里我们需要做处理
        if(this.effect.dirty){
            this._value = this.effect.run()
            //如果当前在effect中访问了计算属性，计算属性可以收集effect
            trackRefValue(this)
        }
        return this._value
    }
    set value(v){
        //这个就是ref的setter
        this.setter(v)
    }
}

export function computed(getterOrOptions){
    let onlyGetter = isFunction(getterOrOptions)
    let getter
    let setter
    if(onlyGetter){
        getter = getterOrOptions
        setter = () => { }
    }else {
        getter = getterOrOptions.get
        setter = getterOrOptions.set
    }
    // console.log(getter,setter)
    return new ComputedRefImpl(getter,setter)  //计算属性ref
}