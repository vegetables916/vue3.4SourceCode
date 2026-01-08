export function isObject(value:any){
    return typeof value === 'object' && value !==null
}

export function isFunction(value:any){
    return typeof value === "function"
}


export function isString(value: any) {
    return typeof value === "string"
}

export * from './shapeFlags'

const hasOwnProperty = Object.prototype.hasOwnProperty;
export const hasOwn = (value, key) => hasOwnProperty.call(value, key);