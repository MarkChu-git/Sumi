# 模块和小组件

模块是会反复用的东西，有名字、有表单、有样子。小组件只为一篇文章里的一个地方而做。

## 模块

打开设置里的**模块**，写下你想要什么，比如“一本书，有封面、作者和一句短评”，再交给 agent：

- **任何聊天工具**：点**复制给 agent**，你的要求和模块的全部写法就在剪贴板里了。把它的回答贴回同一页，先看到样子再决定要不要。哪里写错了，会指出是哪一行。
- **已经连上的 agent**：它从 `how_to_make_a_block` 读到同样的说明，用 `save_block` 保存，模块就有了。
- **写代码的 agent**：可以存成 Skill，文件在你的 Inkstone 的 `/api/blocks/skill`，装上以后直接说就行。
- **Inkstone 自己**：设好了可以提问的模型（[`ASK_URL`](server.md#在外面设置)）就能直接做。

模块的页面上也有同样的输入框，用来提修改，另外还有表单和代码。代码就是一个文件，模块的全部都在里面：

```html
---
block: eatery
label: Restaurant
icon: 🍜
form: mark
fields:
  - { key: name, label: Name, type: text, required: true }
  - { key: score, label: Score, type: number, min: 1, max: 5 }
  - { key: photo, label: Photo, type: picture }
example: '[!eatery name="Ah Po" score=4]'
---

{{#if photo}}<img src="{{photo}}" alt="{{name}}">{{/if}}
<h3>{{name}}</h3>
{{#if score}}<p>{{stars score}}</p>{{/if}}

<style>
h3 { margin: 0; }
</style>
```

不写 HTML，写 `frame: https://maps.example.com/embed/{id}`，就会放进一个网页，适合需要脚本的内容。加上 `from: [https://maps.example.com/at/{id}]`，粘贴这样的网址会自动变成模块。其余写法在 [guide.ts](https://github.com/TuuHub/inkstone/blob/main/src/shared/blocks/guide.ts)，agent 读的也是这一份。

模块有三种写法：单独一行 `[!eatery …]`；以模块名为语言的代码块，适合一行一项的内容；以 `[!poem] 标题` 开头的引用，适合正文里能有的都要能写的内容。

模块不能带脚本，不能碰到自己范围以外的东西，也不能改别处的样式，所以陌生人给的模块可以放心用。模块菜单里的**导出**会给出它的文件，**导入**可以读进来，直接贴到列表上也行。

已发布的文章保持发布时的样子。模块改过以后，它的页面上可以把用到它的文章一起更新。

## 小组件

可以悬停查看的图表、一个小模拟、一幅会动的画：Claude 做的 artifact，或者聊天里展示的东西，都能原样放进正文。它只属于那一个地方，所以不在任何列表里。会反复用的请做成模块。

- **粘贴代码**：直接贴进正文，或者把 `.jsx`、`.html` 文件拖进来。React 组件和 HTML 都可以。撤销一步就变回代码。
- **说出你想要的**：输入 `/`，选**小组件**。你写的话会连同前后的正文一起交给 agent，再把它的回答贴回原处。
- **已经连上的 agent**：用 `make_widget`，会自己放进来。

哪里写错了，会指出是哪一行。代码跟着文章走，随时可以打开来改，或者说说哪里要不一样。

React、recharts、lucide-react、motion、d3、three、chart.js、mathjs、lodash、papaparse、Tailwind 和 shadcn/ui 的常用组件都能用。HTML 里引用的库或 Google 字体会取来存一份，以后都从这里读。小组件在自己的框里运行，不管是谁写的，都看不到也改不了外面的页面。它也不能请求数据，`fetch` 和 `window.claude` 都用不了。https 地址的图片可以显示。
