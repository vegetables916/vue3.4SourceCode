export default function patchAttr(el, key, value){
    if(value == null){
        el.removeAttribute(key);
    }else {
        // 设置属性
        el.setAttribute(key, value);
    }
}