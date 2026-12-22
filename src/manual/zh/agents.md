# 连接 agent

把这个地址给它：`https://write.example.com/mcp`

- **Claude** 和 **ChatGPT**：添加为自定义连接器。
- **Claude Code**：运行 `claude mcp add --transport http inkstone https://write.example.com/mcp`，再用 `/mcp` 登录。
- **其他**支持 MCP over HTTP 的 agent，接法一样。

这时会打开你自己的一个页面，写明是谁想连接、连接后回到哪里，由你决定它能做什么。以后想改或者断开，在设置的 MCP 里。

有的客户端打不开浏览器，就改用密钥：设置、MCP、**用密钥连接**。密钥放在 `Authorization` 请求头里，作为 Bearer 令牌。

| 权限 | 能做什么 |
| --- | --- |
| 只读 | 看文章和旁边的批注。 |
| 可建议 | 还能写批注、提修改建议。你采纳了，正文才会变。 |
| 可编辑 | 还能直接改正文和各项信息，也能新建文章。 |
| 全部 | 还能发布、删除，改空间、对接、存储和设置。 |

每一项都可以单独开关，比如能编辑、能发布，但不能删除。

Agent 用 Markdown 写作，Markdown 没有的内容用 `:::gallery`、`:::callout`、`:::widget` 这类写法。它的修改直接进入打开着的文章，没碰过的部分原样不动。你在它工作时写的也会留下，就算它把整篇送回来也一样。两边改了同一段时，以你的为准，它想写的放在旁边，作为一条建议。没有发布权限的 agent 可以请你发布。

有全部权限的 agent 还能生成[朗读](speech.md)，费用由语音服务向你收取。可编辑的 agent 能准备一篇文章怎么读。它们都看不到 API Token，也不能更换语音服务。

## 问它问题

页边的批注可以交给一个 agent，也可以谁都不给。批注下面会显示它收到了、在看，还是没在听。想让它听着，用平常的话告诉它就行，比如“留意我在 Inkstone 里的批注，来一条答一条”。它会用下面的一种办法：

- 订阅 [MCP Events](https://modelcontextprotocol.io/extensions/events/overview) 的 `comment.created` 事件，有批注就开始新的一轮。轮询、流和 webhook 都支持。哪些客户端能用还在变，Claude Code 要 2.1.345 以上，设好 `CLAUDE_CODE_EXPERIMENTAL_MCP_EVENTS=1`，并且用 `claude mcp add` 添加服务器。用 webhook 的话，你的服务器要能访问外网。
- 调用 `wait_for_comments`，有批注时才返回。所有客户端都能用，但只在它这一轮里有效。

没人听的时候写下的批注会留着，用 `list_comments` 加上 `for_me` 就能看到。
