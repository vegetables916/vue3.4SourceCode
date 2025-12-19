//主要是对节点元素的增删改查
export const nodeOps = {
    //如果第三个元素不传递，等价于不传递appendChild
    insert: (el, parent, anchor?) => parent.insertBefore(el, anchor || null),
    remove(el){
        //移除dom元素
        const parent = el? el.parentNode: null;
        parent && parent.removeChild(el);
    },
    createElement: (type) => document.createElement(type),
    createText: (text) => document.createTextNode(text),
    setText: (node, text) => node.nodeValue = text, //设置文本
    setElementText: (el, text) => el.textContent = text,
    parentNode: (node) => node.parentNode,
    nextSibling: (node) => node.nextSibling,
    createComment: (text: string) => { // 补充该方法
        return document.createComment(text); // 浏览器环境下创建注释节点
    }
}