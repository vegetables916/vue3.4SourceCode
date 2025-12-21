// c d e    2,3,4

function getSequence(arr){
    const result = [0];
    const len = arr.length;
    let start;
    let end;
    let middle;
    for(let i=0;i<len;i++){
        const arrI = arr[i];
        if(arrI !== 0){
            let resultLastIndex = result[result.length - 1];
            if(arr[resultLastIndex] < arrI){
                result.push(i);
                continue;
            }
        }

        start = 0;
        end = result.length - 1;

        while(start < end){
            middle = (start + end) / 2 | 0;

            if(arr[result[middle]] < arrI){
                start = middle + 1;
            }else {
                end = middle;
            }
        }
    }
    return result;
}

const arr = getSequence([1,2,3,4,5,8,9,10,6]);
console.log(arr);