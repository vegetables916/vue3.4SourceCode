import { DirtyLevels } from "./constants";

export function effect(fn,options?){
    // 创建一个响应式effect 数据变化后可以重新执行

    //创建一个effect，只要依赖的属性变化了就要执行回调
    const _effect = new ReactiveEffect(fn,()=>{
        _effect.run();
    })
    _effect.run();

    if(options){
        Object.assign(_effect,options)  //用用户传递的覆盖内置的
    }
    const runner = _effect.run.bind(_effect)
    runner.effect = _effect //可以在run方法上获取到effect的引用
    return runner   //外界可以自己让其重新run
    // return _effect
}

export let activeEffect;

function preCleanEffect(effect){
    effect._depsLength = 0
    effect._trackId++   //每次执行id都加一，如果当前同一个effect执行，id就是相同的
}

function postCleanEffect(effect){
    if(effect.deps.length>effect._depsLength){
        for(let i=effect._depsLength;i<effect.deps.length;i++){
            cleanDepEffect(effect.deps[i],effect)   //删除映射表中对应的effect
        }
        effect.deps.length = effect._depsLength //更新依赖列表的长度
    }
}

export class ReactiveEffect{
    _trackId = 0    //用于记录当前effect执行了几次
    deps = []
    _depsLength = 0
    _running = 0; // 防止effect中修改响应式的值，导致死循环
    _dirtyLevel = DirtyLevels.Dirty
    //创建effect是响应式的
    public active = true
    //fn是用户编写的函数
    //如果fn中依赖的数据发生变化后，需要重新调用——>run()
    constructor(public fn,public scheduler){}
    public get dirty() {
        return this._dirtyLevel === DirtyLevels.Dirty
    }
    public set dirty(value){
        this._dirtyLevel = value?DirtyLevels.Dirty:DirtyLevels.NoDirty
    }
    run(){
        this._dirtyLevel = DirtyLevels.NoDirty
        //让fn执行
        if(!this.active){
            return this.fn()    //不是激活的，执行后，什么都不做
        }
        let lastEffect = activeEffect
        try{
            activeEffect = this
            //每次执行前清除上一次的依赖 effect.deps
            preCleanEffect(this);
            this._running++;
            return this.fn()    //依赖收集 -> state.name  state.age
        } finally {
            this._running--;
            postCleanEffect(this)
            activeEffect = lastEffect;
        }
        // return this.fn();//依赖收集
    }

    stop() {
        if(this.active){
            this.active = false;
            preCleanEffect(this);
            postCleanEffect(this);
        }
    }
}

function cleanDepEffect(dep,effect){
    dep.delete(effect)
    if(dep.size == 0){
        dep.cleanup()   //如果map为空，则删除这个属性
    }
}

export function trackEffect(effect,dep){
    //需要重新收集，将不需要的删掉
    // debugger
    // console.log(effect,dep)
    // console.log(dep.get(effect),effect._trackId)
    if(dep.get(effect)!==effect._trackId){
        dep.set(effect, effect._trackId)
        // console.log('优化了多余的收集')

        let oldDep = effect.deps[effect._depsLength]
        //如果没有存过
        if(oldDep !== dep){
            //删除老的
            if(oldDep){
                cleanDepEffect(oldDep,effect)
            }
            //换成新的
            effect.deps[effect._depsLength++]=dep
        }else{
            effect._depsLength++
        }
    }

    // dep.set(effect,effect._trackId)
    // //我还想让effect和dep关联起来
    // effect.deps[effect._depsLength++] = dep
}

export function triggerEffects(dep){
    for(const effect of dep.keys()){
        //当前这个值不脏，但是触发更新需要将值变为脏值
        if(effect._dirtyLevel < DirtyLevels.Dirty){
            effect._dirtyLevel = DirtyLevels.Dirty
        }
        if(effect.scheduler){
            if(!effect._running)
                effect.scheduler()  //->effect.run()
        }
    }
}