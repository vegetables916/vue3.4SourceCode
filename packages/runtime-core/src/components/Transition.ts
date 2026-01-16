import { getCurrentInstance } from "../component";
import { h } from "../h";

function nextFrame(fn){
    requestAnimationFrame(() => {
        requestAnimationFrame(fn);
    });
}

export function resolveTransionProps(props){
    // enterFrom    enterActive    enterTo
    // leaveFrom    leaveActive    leaveTo

    const {
        name = 'v', 
        enterFromClass = `${name}-enter-from`,
        enterActiveClass = `${name}-enter-active`,
        enterToClass = `${name}-enter-to`,
        leaveFromClass = `${name}-leave-from`,
        leaveActiveClass = `${name}-leave-active`,
        leaveToClass = `${name}-leave-to`,
        onBeforeEnter,
        onEnter,
        onLeave,
    } = props;
    return {
        onBeforeEnter(el){
            onBeforeEnter && onBeforeEnter(el);
            el.classList.add(enterFromClass);
            el.classList.add(enterActiveClass);
        },
        onEnter(el, done){

            const resolve = () => {
                el.classList.remove(enterToClass);
                el.classList.add(enterActiveClass);
                done && done();
            }

            onEnter && onEnter(el, resolve);

            // 添加后，再移除，而不是马上移除
            nextFrame(() => {   // 保证动画的产生
                el.classList.remove(enterFromClass);
                el.classList.add(enterToClass);

                if(!onEnter || onEnter.length <= 1){
                    el.addEventListener('transitionEnd', resolve);
                }
            })
        },
        onLeave(el, done){
            const resolve = () => {
                el.classList.remove(leaveActiveClass);
                el.classList.add(leaveToClass);
                done && done();
            }
            onLeave && onLeave(el, resolve);
            el.classList.add(leaveFromClass);   // 当前状态red, leaveFrom  yellow 加一个过渡
            document.body.offsetHeight; // 立刻绘制成yellow
            el.classList.add(leaveActiveClass);

            nextFrame(() => {
                el.classList.remove(leaveFromClass);
                el.classList.add(leaveToClass);

                if(!onLeave || onEnter.length <= 1){
                    el.addEventListener('transitionend', resolve);
                }
            })
        },
    }
}

export function Transition(props, { slots }) {
    console.log(props, slots);


    // 函数式组件的功能比较少， 为了方便函数式组件处理了属性
    // 处理属性后传递给有状态的组件 setup
    return h(BaseTranstionImple, resolveTransionProps(props), slots);
}

const BaseTranstionImple = {   // 真正的组件只需要渲染的时候调用封装后的钩子即可
    props: {
        onBeforeEnter: Function,
        onEnter: Function,
        onLeave: Function,
    },
    setup(props, {slots}) {
        return () => {
            const vnode = slots.default && slots.default();
            if (!vnode) {
                return;
            }
            // 渲染前（离开） 和 渲染后（进入）
            // const oldVnode = instance.subTree; // 之前的虚拟节点
            vnode.transition = {
                beforeEnter: props.onBeforeEnter,
                enter: props.onEnter,
                leave: props.onLeave,
            };
            return vnode;
        };
    }
}