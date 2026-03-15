# 大学城美食地图（Campus Food Map）

一个面向学生的「校园周边美食指南」网页应用：用手绘风格 UI，把“吃什么”的决策过程变得更直观、更轻量，并提供基础的账号与评论能力。

## 功能说明

- **首页**  
  - 手绘风格的地图区，接入 Leaflet + OpenStreetMap 显示餐厅位置  
  - 今日推荐（基于校区 + 评分 + 距离 + 人均的简单规则）  
- **餐厅浏览**  
  - 卡片式列表：餐厅名称、菜系、评分、人均、距离  
- **搜索与筛选**  
  - 搜索：餐厅名 / 菜系 / 推荐菜 / 地址  
  - 筛选：菜系、人均区间  
  - 排序：评分、距离、人均  
- **餐厅详情**  
  - 点击卡片弹出详情：图片占位、推荐菜、学生评价（含动态评论）、地址、距离与通勤估算  
- **账号与评论**  
  - 本地注册 / 登录（基于浏览器 localStorage 的小型“数据库”）  
  - 登录后可在餐厅详情中发布自己的学生评价  
- **校区切换**  
  - 支持 4 个校区（可自行扩展到 3-5 所学校）

## 文件结构

```
campus-food-map/
│
├── index.html
├── styles.css
├── main.js
├── images/
│
└── README.md
```

## 如何运行

1. 直接用浏览器打开 `index.html` 即可运行（无需安装依赖）。
2. 如果你想本地起一个静态服务（可选），也可以使用任意方式，例如 VSCode Live Server。

## 部署到 GitHub Pages（公开访问链接）

### 步骤一：在 GitHub 上新建仓库

1. 登录 **https://github.com**
2. 右上角 **+** → **New repository**
3. **Repository name** 填：`campus-food-map`（或任意英文名，不要空格）
4. 选 **Public**，**不要**勾选 “Add a README file”
5. 点击 **Create repository**

### 步骤二：把本地项目推上去

在项目目录下执行（把 `你的用户名` 换成你的 GitHub 用户名，`campus-food-map` 换成你上一步起的仓库名）：

```bash
cd c:\美团AIcoding笔试\campus-food-map

git remote add origin https://github.com/你的用户名/campus-food-map.git
git push -u origin main
```

若提示认证，按提示用浏览器登录 GitHub 或使用 Personal Access Token。

### 步骤三：开启 GitHub Pages

1. 打开你的仓库页面，例如：**https://github.com/你的用户名/campus-food-map**
2. 进入 **Settings** → 左侧 **Pages**
3. 在 **Build and deployment** 中：
   - **Source** 选 **Deploy from a branch**
   - **Branch** 选 **main**，文件夹选 **/ (root)** → **Save**

### 步骤四：访问站点

等待约 1～2 分钟部署完成后，在浏览器打开：

**https://你的用户名.github.io/campus-food-map/**

即可公网访问大学城美食地图。

## 自定义数据

餐厅数据在 `main.js` 的 `Data.restaurants` 中：

- 新增/修改餐厅：复制一个对象并调整字段即可  
- 扩展校区：在 `Data.campuses` 添加校区，并让餐厅的 `campusId` 对应即可

