## 1.reactive

1. 作用：返回响应式对象（只能对对象进行代理）

2. 具体步骤：

   要求：reactive函数收到一个对象，返回一个响应式对象

   1. reactive中需要一个映射存储对象和响应式对象的映射关系，避免重复创建相同对象的响应式对象（`WeakMap()`）
   2. 对于一个已经代理的对象，我们应该不做代理，直接返回它本身
   3. 如果reactive传的值不为对象，我们应该直接返回它

3. 关键源码：

   ```js
   //2.1
   const reactiveMap = new WeakMap();
   let proxy = new Proxy(target,mutableHandlers);
   //根据对象缓存 代理后的结果
   reactiveMap.set(target,proxy)
   //2.2
   export enum ReactiveFlags {
       IS_REACTIVE = "__v_isReactive"
   }
   if(target[ReactiveFlags.IS_REACTIVE]){
       return target;
   }
   //2.3
   export function isObject(value:any){
       return typeof value === 'object' && value !==null
   }
   if (!isObject(target)) {
       return;
   }
   ```

4. proxy的`mutableHandlers`（依赖收集和触发响应式的关键入口）

   作用：1.触发依赖执行

   ​			2.触发响应式

   ​			3.修改属性值

   ​			4.获得属性值（关键：当取值为对象时，需要对这个对象进行代理）

5. 关键源码

   ```js
   //4.1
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
   track(target,key);
   //4.2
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
   //4.3
   set(target, key, value, recevier){
   
           let oldValue = target[key]
   
           let result = Reflect.set(target, key, value, recevier)
           if(oldValue !== value){
               //需要触发页面更新
               trigger(target, key, value, oldValue)
           }
           return result
       }
   //4.4
   get(target,key,recevier){
           if(key === ReactiveFlags.IS_REACTIVE){
               return true;
           }
           track(target,key);  //收集这个对象上的这个属性，和effect关联在一起
           // console.log(activeEffect,key)
   
           let res = Reflect.get(target, key, recevier);
           if(isObject(res)){//当取的值是对象时，我需要对这个对象再进行代理
               return reactive(res)
           }
           return res;
       }
   ```
   

## 2.effect































