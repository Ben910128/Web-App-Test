# 05.04 · Parquet 目录约定

## 目录结构约定

共享盘上的 Parquet 文件按以下规则组织：

**大表（事实表）：Hive 分区格式**
```
\\server\shared\parquet\
  /orders/
    /year=2026/month=01/
      part-0000.parquet
    /year=2026/month=02/
      part-0000.parquet
```

**小表（维度表）：单文件**
```
\\server\shared\parquet\
  customers.parquet
  products.parquet
```

文件名（或目录名）与表名**一一对应**。

## 分区规范

| 类型 | 格式 | 分区列 |
|---|---|---|
| 事实表 | `year={YYYY}/month={MM}/` | 业务日期字段 |
| 维度表 | 单文件 | 不分区 |

分区信息在数据字典 `tables` sheet 的 `partition_type` 和 `partition_col` 列中标注。

## 本地同步

用户在 VS Code 中运行 `00_init.ipynb` 时，`sync_parquet()` 自动触发：

```mermaid
flowchart TD
    A[sync_parquet 调用] --> B{服务器上是目录还是文件？}
    B -->|目录·分区表| C[增量同步\n只同步有变化的分区]
    B -->|.parquet 文件·单文件表| D[检查时间戳\n有更新才同步]
    C --> E[写入 Input/DB/{table}/]
    D --> F[写入 Input/DB/{table}.parquet]
```

## 同步规则

| 表的状态 | 同步行为 |
|---|---|
| 本次新增 | 强制同步 |
| 沿用上版 | 检查修改时间，有更新才同步 |
| 本版移除 | 不同步，本地文件保留（用户手动清理） |
| 服务器不存在 | 记录日志，跳过 |

## DuckDB 视图注册

`register_parquet_views()` 自动判断类型：

- **目录**：`read_parquet('Input/DB/orders/**/*.parquet', hive_partitioning=true)`
- **单文件**：`read_parquet('Input/DB/customers.parquet')`

查询时 DuckDB 自动做分区裁剪，只读需要的分区文件。

## 注意事项

- Parquet 文件由数据团队单独准备，不在本平台流程内
- 本平台只约定目录结构，不负责从 Hive 导出
- VPN 访问时同步速度较慢，建议在局域网内完成首次同步
- 增量同步依赖文件修改时间，服务器时钟需要准确
