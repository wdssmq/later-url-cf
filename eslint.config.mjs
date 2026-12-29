import antfu from '@antfu/eslint-config'

export default antfu({
    astro: true,
    rules: {
        'style/indent': ['error', 4],
        'style/linebreak-style': ['error', 'unix'],
        'style/quotes': ['error', 'single'],
        'style/semi': ['error', 'never'],
        'spaced-comment': ['error', 'always'],

        // ----------------------

        // 对象或数组的拖尾逗号
        // always-multiline 表示只有在多行时才需要拖尾逗号
        'style/comma-dangle': [1, 'always-multiline'],

        // 箭头函数参数括号
        // as-needed 表示只有在需要时才添加括号
        'style/arrow-parens': [
            1,
            'as-needed',
            { requireForBlockBody: true },
        ],

        // 变量声明后未使用
        // args: "none" 表示不检查函数参数是否被使用
        'unused-imports/no-unused-vars': [
            1,
            { args: 'none' },
        ],

        // 函数圆括号之前的空格
        // anonymous: "never" 表示匿名函数不允许空格
        // named: "never" 表示命名函数不允许空格
        'style/space-before-function-paren': [
            1,
            {
                anonymous: 'never',
                named: 'never',
            },
        ],

        // 禁止不规则的空白
        'no-irregular-whitespace': [
            2,
            {
                skipStrings: true,
                skipRegExps: true,
            },
        ],
    },
})
