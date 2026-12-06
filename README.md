# 阴差令试玩版

这个仓库用于发布《阴差令》的浏览器试玩版。GitHub Actions 会在 `main` 更新后检查 JavaScript、在 Chrome 中加载游戏，再把 `site/` 发布到 GitHub Pages。

## 发布更新

在发布仓库根目录执行。将第一个命令中的路径替换为本机游戏项目的 `prototype/` 目录。

```sh
bash scripts/sync-prototype.sh /path/to/yinchailing/prototype
git add -A site
git commit -m "chore: update Yin Chai Ling playtest"
git push origin main
```

想重发当前的 `main` 时，在 GitHub 的 **Actions → Deploy playtest → Run workflow** 选择 `main`。要恢复之前的版本，可以撤销对应的更新提交并推送。
