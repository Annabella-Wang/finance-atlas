# Annabella 的财务笔记本

将解压后的文件和 images 文件夹上传至 GitHub 仓库根目录。进入 Settings → Pages，选择 Deploy from a branch、main 和 /(root)，保存。Pages 页面列出读者使用的网站地址。

## 使用 HTML 编辑本更新

在本地 Annabella-Editor.html 中写作、插图并勾选要收录的章节，点击「保存可续编副本」。准备上线时选择「发布到读者网址」。可以下载生成的 `书稿.md` 并通过 [GitHub 上传页](https://github.com/Annabella-Wang/finance-atlas/upload/main) 原名提交到 `main`，也可在编辑本的「直接从编辑本发布」中使用仅限此仓库、具有 Contents 读写权限的 fine-grained token。发布完成后，[公开立体书](https://annabella-wang.github.io/finance-atlas/) 会使用新版书稿。

## 手动编辑书稿

在仓库打开「书稿.md」，点铅笔，在对应标题下面写作，再点 Commit changes 提交到发布分支。发布后读者刷新原网址就能看到新内容。

新增小节时，在相应章节末尾另起一行写「【节】1.3.4 小节标题」，下一行开始写正文。新章用「【章】」。已有标题后的英文编号用于保持原链接，请保留。插图先上传到 images 文件夹，再在单独一行写 ![图注](images/my-figure.png)。

线上书以这份书稿为准。独立下载的 HTML 用于离线阅读。
