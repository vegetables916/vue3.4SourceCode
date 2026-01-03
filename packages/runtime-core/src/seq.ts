export default function getSequence(arr) {
    console.log(arr)
    const result = [0];
    const p = result.slice(0);  // 用于存放索引的
    const len = arr.length;
    let start;
    let end;
    let middle;
    for (let i = 0; i < len; i++) {
        const arrI = arr[i];
        if (arrI !== 0) {
            let resultLastIndex = result[result.length - 1];
            if (arr[resultLastIndex] < arrI) {
                p[i] = result[result.length - 1];   // 正常放入的时候，前一个节点索引就是result中的最后一个
                result.push(i); // 直接将当前的索引放入到结果集即可
                continue;
            }
        }

        start = 0;
        end = result.length - 1;

        while (start < end) {
            middle = (start + end) / 2 | 0;

            if (arr[result[middle]] < arrI) {
                start = middle + 1;
            } else {
                end = middle;
            }
        }

        if (arrI < arr[result[start]]) {
            p[i] = result[start - 1];   //找到的那个节点的前一个
            result[start] = i;
        }
    }
    console.log(result)

    // p为前驱节点的列表，需要根据最后一个节点做追溯
    let l = result.length;
    let last = result[l - 1];

    while (l-- > 0) {
        result[l] = last;
        last = p[last];
    }

    // 需要创建一个前驱节点，进行倒序追溯（因为最后一项，一定不会错的）
    // console.log(p);
    return result;
}
