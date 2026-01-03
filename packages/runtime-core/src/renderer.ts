import { reactive } from "packages/reactivity/src/reactive";
import { ShapeFlags } from "../../shared/src/shapeFlags";
import { Fragment, isSameVnode, Text } from "./createVnode";
import getSequence from "./seq";
import { ReactiveEffect } from "packages/reactivity/src/effect";
import { queueJob } from "./scheduler";

export function createRenderer(renderOptions) {
    // core中不关心如何渲染

    const {
        insert: hostInsert,
        remove: hostRemove,
        createElement: hostCreateElement,
        createText: hostCreateText,
        setText: hostSetText,
        setElementText: hostSetElementText,
        parentNode: hostParentNode,
        nextSibling: hostNextSibling,
        patchProp: hostPatchProp,
    } = renderOptions;

    const mountChildren = (children, container) => {
        for (let i = 0; i < children.length; i++) {
            // children[i]可能是纯文本
            patch(null, children[i], container);
        }
    }

    const mountElement = (vnode, container, anchor) => {
        // console.log(vnode)
        const { type, children, props, shapeFlag } = vnode;

        // 第一次渲染的时候让虚拟节点和真实的dom创建关联 vnode.el = 真实dom
        // 第二次渲染新的vnode，可以和上一次的vnode做比对，之后更新对应的el元素，可以后续再复用这个dom元素
    
        let el = vnode.el = hostCreateElement(type);

        if (props) {
            for (let key in props) {
                hostPatchProp(el, key, null, props[key]);
            }
        }
        if (shapeFlag & ShapeFlags.TEXT_CHILDREN) {
            hostSetElementText(el, children);
        } else if (shapeFlag & ShapeFlags.ARRAY_CHILDREN) {
            mountChildren(children, el);
        }

        hostInsert(el, container, anchor);
    }

    const processElement = (n1, n2, container, anchor) => {
        if (n1 === null) {
            //初始化操作
            mountElement(n2, container, anchor);
        } else {
            patchElement(n1, n2, container);
        }
    }

    const patchProps = (oldProps, newProps, el) => {
        for(let key in newProps){
            hostPatchProp(el, key, oldProps[key], newProps[key]);
        }
        for(let key in oldProps){
            if(!(key in newProps)){ // 以前多的现在需要删除掉
                hostPatchProp(el, key, oldProps[key], null);
            }
        }
    }

    const unmountChildren = (children) => {
        for(let i = 0; i < children.length; i++){
            let child = children[i];
            unmount(child);
        }
    }

    // vue3中分为两种 全量diff（递归diff）和快速diff（靶向更新）-> 基于模板编译的
    const patchKeyChildren = (c1, c2, el) => {
        // 比较两个儿子的差异来更新el
        // [a, b, c]
        // [a, b, d, e]
        let i = 0; //开始的索引
        let e1 = c1.length -1; // 第一个数组的尾部索引
        let e2 = c2.length -1; // 第二个数组的尾部索引

        while(i <= e1 && i <= e2){
            const n1 = c1[i];
            const n2 = c2[i];
            if(isSameVnode(n1, n2)){
                patch(n1, n2, el);  // 更新当前节点的属性和儿子（递归比较子节点）
            }else{
                break;
            }
            i++;
        }

        while (i <= e1 && i <= e2) {
            const n1 = c1[e1];
            const n2 = c2[e2];
            if(isSameVnode(n1, n2)){
                patch(n1, n2, el);
            }else{
                break;
            }
            e1--;
            e2--;
        }
        // 处理增加和删除的特殊情况
        if(i > e1){
            // 新的多
            if(i <= e2){
                // 有插入部分
                let nextPos = e2 + 1;   //看一下当前元素下一个元素是否存在
                let anchor = c2[nextPos]?.el;
                while(i <= e2){
                    patch(null, c2[i], el, anchor);
                    i++;
                }
            }
        }else if(i > e2){
            if(i <= e1){
                while(i <= e1){
                    unmount(c1[i]);
                    i++;
                }
            }
        }else{
            let s1 = i;
            let s2 = i;
            const keyToNewIndexMap = new Map(); //做一个映射表用于快速查找，看老的是否在新的里面，没有就删除，有就更新
            
            let toBePatched = e2 - s2 + 1;  // 要倒序插入的个数

            let newIndexToOldMapIndex = new Array(toBePatched).fill(0);
            
            // 根据新的节点，找到对应的老的位置
            for(let i = s2; i <= e2; i++){
                const vnode = c2[i];
                keyToNewIndexMap.set(vnode.key, i);
            }
            // console.log(keyToNewIndexMap)

            for(let i = s1; i <= e1; i++){
                const vnode = c1[i];
                const newIndex = keyToNewIndexMap.get(vnode.key);
                if(newIndex == undefined){
                    //如果新的里面找不到，则说明老的有的要删除掉
                    unmount(vnode);
                }else{
                    // 比较前后节点的差异，更新属性和儿子
                    newIndexToOldMapIndex[newIndex - s2] = i + 1;
                    patch(vnode, c2[newIndex], el); //复用
                }
            }
            // 调整顺序
            // 按照新的队列倒序插入insertBefore 通过参照物往前面插入
            // 创建过程中，可能新的元素多，需要创建

            //先从索引为3的位置倒序插入
            let increasingSeq = getSequence(newIndexToOldMapIndex);
            let j = increasingSeq.length - 1;   // 索引

            for (let i = toBePatched - 1; i >= 0; i--){
                let newIndex = s2 + i;  //h 对应的索引，找他的像一个元素作为参照物，来进行插入
                let anchor = c2[newIndex + 1]?.el;
                let vnode = c2[newIndex];
                if(!vnode.el){
                    patch(null, vnode, el, anchor);
                }else {
                    if(i == increasingSeq[j]){
                        j--;    // diff优化
                    }else{
                        hostInsert(vnode.el, el, anchor);
                    }
                }
            }
        }

    }

    const patchChildren = (n1, n2, el) => {
        const c1 = n1.children;
        const c2 = n2.children;
        const prevShapeFlag = n1.shapeFlag;
        const shapeFlag = n2.shapeFlag;

        // 1. 新的是文本，老的是数组，移除老的
        // 2. 新的是文本，老的也是文本，内容不相同替换
        // 3. 老的是数组，新的是数组，全量 diff 算法
        // 4. 老的是数组，新的不是数组，移除老的子节点
        // 5. 老的是数组，新的是空
        // 6. 老的是文本，新的是数组

        if(shapeFlag & ShapeFlags.TEXT_CHILDREN){
            // 1.新为文本，老为数组
            if(prevShapeFlag & ShapeFlags.ARRAY_CHILDREN){
                unmountChildren(c1);
            }
            // 2.新老为文本
            if(c1 !== c2){
                hostSetElementText(el, c2);
            }
        }else{
            if(prevShapeFlag & ShapeFlags.ARRAY_CHILDREN){
                if(shapeFlag & ShapeFlags.ARRAY_CHILDREN){
                    // 3.新老都为数组,diff
                    patchKeyChildren(c1, c2, el);
                }else{
                    // 4.老的是数组，新不是数组
                    unmountChildren(c1);
                }
            }else{
                // 5.老为文本，新为空
                if(shapeFlag & ShapeFlags.ELEMENT){
                    hostSetElementText(el, "");
                }

                // 6.老为文本，新为数组
                // 看似执行5，实则全在计算中
                if(shapeFlag & ShapeFlags.ARRAY_CHILDREN){
                    mountChildren(c2, el);
                }
            }
        }

    }

    const patchElement = (n1, n2, container) => {
        // 1.比较元素的差异，需要复用dom元素
        // 2.比较属性和元素的子节点
        let el = n2.el = n1.el; // 对dom元素的复用
        let oldProps = n1.props || {};
        let newProps = n2.props || {};

        // hostPatchProp只针对某个属性来处理 class | style | event | attr
        patchProps(oldProps, newProps, el);
        patchChildren(n1, n2, el);
    }

    const processText = (n1, n2, container) => {
        if(n1 == null){
            // 1.虚拟节点要关联真实节点
            // 2.将节点插入到页面中
            hostInsert((n2.el = hostCreateText(n2.children)), container);
        }else{
            const el = (n2.el = n1.el);
            if(n1.children !== n2.children){
                hostSetText(el, n2.children);
            }
        }
    }

    const processFragment = (n1, n2, container) => {
        if(n1 == null){
            mountChildren(n2.children, container);
        }else{
            patchChildren(n1, n2, container);
        }
    }

    // 初始化属性
    const initProps = (instance, rawProps) => {
        const props = {};
        const attrs = {};
        const propsOptions = instance.propsOptions || {};  //组件中定义的

        if(rawProps){
            for(let key in rawProps){   
                //用所有的来分裂
                const value = rawProps[key];  // value String | number
                if(key in propsOptions){  // propsOptions[key] === value
                    props[key] = value;   // 应为shollowreactive，props不需要深度监控，因为组件不能更改props
                }else{
                    attrs[key] = value;
                }
            }
        }
        instance.attrs = attrs;
        instance.props = reactive(props);
    };

    const mountComponent = (vnode, container, anchor) => {
        // 组件可以基于自己的状态重新渲染
        const { data = () => {}, render, props: propsOptions = {} } = vnode.type;
        const state = reactive(data()); // 组件的状态

        const instance = {
            state,  // 状态
            vnode,  // 组件的虚拟节点
            subTree: null, // 子树
            isMounted: false, // 是否挂载完成
            update: null, // 组建的更新的函数
            props: {},
            attrs: {},
            propsOptions,
            component: null,
        };

        // 根据propsOptions 来区分出 props，attrs
        vnode.component = instance;
        // 元素更新： n2.el = n1.el
        // 组件更新： n2.subTree.el = n1.subTree.el ==> n2.component.subTree.el = n1.component.subTree.el
        initProps(instance, vnode.props);
        console.log(instance)
        const componentUpdateFn = () => {
            // 我们要区分，是第一次的还是之后的
            if(!instance.isMounted){
                const subTree = render.call(state, state);
                patch(null, subTree, container, anchor);
                instance.isMounted = true;
                instance.subTree = subTree;
            }else {
                // 基于状态的组件更新
                const subTree = render.call(state, state);
                patch(instance.subTree, subTree, container, anchor);
                instance.subTree = subTree;
            }
            
        }

        const effect = new ReactiveEffect(componentUpdateFn, () => queueJob(update));
        const update = instance.update = () => effect.run();

        update();
       
    }

    const processComponent = (n1, n2, container, anchor) => {
        if(n1 === null){
            mountComponent(n2, container, anchor);
        }else{
            //组件的更新

        }
    }

    //渲染走这里，更新也走这里
    const patch = (n1, n2, container, anchor = null) => {
        if (n1 === n2) {
            //两次渲染同一个元素，直接跳过
            return;
        }

        if(n1 && !isSameVnode(n1, n2)){
            unmount(n1);
            n1 = null;
        }
        const { type, shapeFlag } = n2;
        switch(type){
            case Text:
                processText(n1, n2, container);
                break;
            case Fragment:
                processFragment(n1, n2, container);
                break;
            default:
                if(shapeFlag & ShapeFlags.ELEMENT){
                    processElement(n1, n2, container, anchor);  // 对元素处理

                }else if(shapeFlag & ShapeFlags.COMPONENT){
                    // 对组件的处理，函数式组件（vue3中函数式组件已经废弃了，没有性能节约）
                    processComponent(n1, n2, container, anchor);
                }
        }
    }

    function unmount(vnode){
        if(vnode.type === Fragment){
            unmountChildren(vnode.children);
        }
        hostRemove(vnode.el);
        vnode.el = null;
    }

    //多次调用render 会进行虚拟节点的比较，再进行更新
    const render = (vnode, container) => {
        if(vnode === null){
            // 需要移除当前容器中的dom元素
            if(container._vnode){
                unmount(container._vnode);
            }
        }else{
            //将虚拟节点变成真实节点进行渲染
            patch(container._vnode || null, vnode, container);
            container._vnode = vnode;
        }
    }
    return {
        render
    }
}
// unmount: 移除节点
// patch: 虚拟节点变成真实节点进行渲染
// processElement(n1, n2, container, anchor): 对元素进行处理，n1为老的虚拟节点，n2为新的，container为容器