// 模板编译分为三步：
// 1. 将模板转换成ast语法树
// 2. 转化生成codegennode
// 3. 转化成render函数

import { NodeTypes } from "./ast.js";

function createParserContext(content){
    return {
        originalSource: content,
        source: content, // 字符串会不停的减少
        line: 1,
        column: 1,
        offset: 0,
    }
}

function isEnd(context){
    const c = context.source;
    if(c.startsWith('</')){
        // 如果是闭合标签，也要停止循环
        return true;
    }
    return !c;
}

function advancePositionMutation(context, c, endIndex){
    let lineCount = 0;
    let linePos = -1;
    
    for(let i = 0; i < endIndex; i++){
        if(c.charCodeAt(i) == 10){
            lineCount++;
            linePos = i;
        }
    }
    context.offset += endIndex;
    context.line += lineCount;
    context.column = linePos == -1 ? context.column + endIndex : endIndex - linePos;
}

function advanceBy(context, endIndex){
    let c = context.source;
    advancePositionMutation(context, c, endIndex);
    context.source = c.slice(endIndex);
}

// function advanceBy(context: any, endIndex: number) {
//     const { source } = context
//     const advanceStr = source.slice(0, endIndex)

//     // 更新偏移量
//     context.offset += endIndex

//     // 更新行列号
//     let newlineCount = 0
//     for (let i = 0; i < advanceStr.length; i++) {
//         if (advanceStr[i] === '\n') {
//             newlineCount++
//         }
//     }

//     context.line += newlineCount
//     if (newlineCount > 0) {
//         // 新行从最后一行的换行符后开始计算列
//         context.column = advanceStr.length - advanceStr.lastIndexOf('\n')
//     } else {
//         context.column += endIndex
//     }

//     // 更新 source
//     context.source = source.slice(endIndex)
// }

function parseTextData(context, endIndex){
    const content = context.source.slice(0, endIndex);
    advanceBy(context, endIndex);
    return content;
}

function getCursor(context){
    let {line, column, offset} = context;
    return {line, column, offset};
}

function getSelection(context: any, start: any) {
    return {
        start,
        end: getCursor(context),
        source: context.originalSource.slice(start.offset, context.offset),
    }
}

function parseText(context){
    let tokens = ['<', '{{']; // 找当前离得最近的词法
    let endIndex = context.source.length; // 先假设找不到

    for(let i = 0; i < tokens.length; i++){
        const index = context.source.indexOf(tokens[i], 1);
        if(index !== -1 && endIndex > index){
            endIndex = index;
        }
    }
    let start = getCursor(context);
    let content = parseTextData(context, endIndex); // 这里应该更新位置
    // 0 ~ endIndex 为文字内容
    return {
        type: NodeTypes.TEXT,
        content,
        loc: getSelection(context, start),
    }
}

function advanceSpaces(context){
    const match = /^[ \t\r\n]+/.exec(context.source);

    if(match){ // 删除空格
        advanceBy(context, match[0].length);
    }

}

function parseAttributeValue(context){
    let quote = context.source[0];
    const isQuoted = quote === '"' || quote === "'";
    let content;
    if(isQuoted){
        advanceBy(context, 1);
        const endIndex = context.source.indexOf(quote, 1);
        content = parseTextData(context, endIndex); // slice()
        advanceBy(context, 1);

    }else {
        content = context.source.match(/([^ \t\r\n/>])+/)[1]; // 取出内容
        advanceBy(context, content.length);
        advanceSpaces(context); // 删除空格
    }
    return content;
}

function parseAttribute(context){
    const start = getCursor(context);
    // a = '1'
    let match = /^[^\t\r\n\f />][^\t\r\n\f />=]*/.exec(context.source);
    const name = match[0];
    let value;
    advanceBy(context, name.length);
    if(/^[\t\r\n\f ]*=/.test(context.source)){
        advanceSpaces(context);
        advanceBy(context, 1);
        advanceSpaces(context);

        value = parseAttributeValue(context);
    }
    let loc = getSelection(context, start);
    return {
        type: NodeTypes.ATTRIBUTE,
        name,
        value: {
            type: NodeTypes.TEXT,
            content: value,
            loc,
        },
        loc: getSelection(context, start),
    }
}

function parseAttributes(context){
    const props = [];
    while(context.source.length > 0 && !context.source.startsWith('>')){
        props.push(parseAttribute(context));
        advanceSpaces(context);
    }
    return props;
}

function parseTag(context){
    const start = getCursor(context);
    // 以<开头、>结尾，支持结束标签的前置/（即</开头），标签名以小写字母开头，后续可跟除制表符、回车、换行、/、>外的任意字符。
    // const match = /^<\/?([a-z][^\t\r\n/>]*)>/.exec(context.source)
    const match = /^<\/?([a-z][^ \t\r\n/>]*)/.exec(context.source)
    const tag = match[1];
    advanceBy(context, match[0].length); // 删除匹配到的内容
    advanceSpaces(context); // 空格移除

    let props = parseAttributes(context);
    const isSelfClosing = context.source.startsWith('/>');
    advanceBy(context, isSelfClosing ? 2 : 1);
    return {
        type: NodeTypes.ELEMENT,
        tag,
        isSelfClosing,
        loc: getSelection(context, start), // 开头标签解析后的信息
        props,
    }
}

function parseElement(context){
    const ele = parseTag(context);

    const children = parseChilren(context); // 递归的解析儿子节点，但是解析的时候如果是结尾标签需要跳过
    if(context.source.startsWith('</')){ // <div></div>
        parseTag(context); // 闭合标签没有意义，直接移除即可
    }
    (ele as any).children = children;
    (ele as any).loc = getSelection(context, ele.loc.start);

    return ele;
}

function parseInterpolation(context: any) {
    const start = getCursor(context)
    advanceBy(context, 2) // 删除 {{
    advanceSpaces(context)
    const contentStart = getCursor(context)
    const closeIndex = context.source.indexOf('}}', 2)
    if (closeIndex === -1) {
        throw new Error('Unterminated interpolation')
    }
    const pContent = context.source.slice(0, closeIndex).trim() // 先算出内容长度
    const content = parseTextData(context, pContent.length) // 跳过内容
    const loc = getSelection(context, contentStart) // 计算 content 的 loc

    advanceSpaces(context)
    advanceBy(context, 2)

    return {
        type: NodeTypes.INTERPOLATION,
        content: {
            type: NodeTypes.SIMPLE_EXPRESSION,
            content,
            loc,
        },
        loc: getSelection(context, start),
    }
}

function parseChilren(context){
    const nodes = [];
    while(!isEnd(context)){
        const c = context.source; // 现在解析的内容
        let node;
        if(c.startsWith('{{')){ // {{}}
            node = parseInterpolation(context);
        }else if(c[0] === '<'){ // <div>
            node = parseElement(context);
        }else{ // 文本
            node = parseText(context);
        }
        // 状态机
        nodes.push(node);
    }

    for(let i = 0;i < nodes.length; i++){
        let node = nodes[i];
        // 将空节点进行压缩
        if(node.type === NodeTypes.TEXT){
            // 如果是空白字符，清空
            if(!/[^\t\r\n\f ]/.test(node.content)){
                node[i] = null; // 空白字符清空
            }else{
                node.content = node.content.replace(/[\t\r\n\f ]+/g, " ");
            }
        }
    }
    return nodes.filter(Boolean);
}

function createRoot(children){
    return {
        type: NodeTypes.ROOT,
        children: children,
    }
}

function parse(template){
    // 根据template产生一棵树 line column offset
    const context = createParserContext(template);
    return createRoot(parseChilren(context));
}

export {parse};