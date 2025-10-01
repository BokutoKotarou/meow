const ResponseSuccessDetail = (data, requestId) => {
    return {
        code: 0,
        message: 'Success',
        requestId: requestId,
        data: data
    };
}

const ResponseSuccessList = (data, pageInfo, requestId) => {
    return {
        code: 0,
        message: 'Success',
        requestId: requestId,
        data: data,
        pageInfo: pageInfo
    };
}

export {
    ResponseSuccessDetail,
    ResponseSuccessList
}