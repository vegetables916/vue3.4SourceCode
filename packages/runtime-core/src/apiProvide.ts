import { currentInstance } from "./component";

export function provide(key, value) {
    if(!currentInstance) return ; // 建立在组件基础上的
    const parentProvide = currentInstance.parent?.provides; // 获取父组件的provide
    let provides = currentInstance.provides;
    if(parentProvide === provides){
        // 如果在子组件上新增了 provides 需要拷贝一份全新的
        provides = currentInstance.provides = Object.create(null);
    }
    provides[key] = value;
}

export function inject(key, defaultValue) {
    if(!currentInstance) return ;
    // p1, p2, p3 provides 都是同一个
    const provides = currentInstance.parent?.provides;
    if(provides && key in provide){
        return provides[key]; // 直接从provides中取出来使用
    }else {
        return defaultValue; // 默认的inject
    }
}