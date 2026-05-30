def bar_chart(title: str, x_data: list, y_data: list, out_path: str = None):
    """
    生成 pyecharts 柱状图

    Args:
        title: 图表标题
        x_data: X 轴数据列表
        y_data: Y 轴数据列表
        out_path: 输出 HTML 路径（可选）

    Returns:
        pyecharts Bar 对象
    """
    from pyecharts.charts import Bar
    from pyecharts import options as opts

    bar = (
        Bar()
        .add_xaxis(x_data)
        .add_yaxis(title, y_data)
        .set_global_opts(title_opts=opts.TitleOpts(title=title))
    )
    if out_path:
        bar.render(out_path)
    return bar


def line_chart(title: str, x_data: list, y_data: list, out_path: str = None):
    """
    生成 pyecharts 折线图

    Args:
        title: 图表标题
        x_data: X 轴数据列表
        y_data: Y 轴数据列表
        out_path: 输出 HTML 路径（可选）

    Returns:
        pyecharts Line 对象
    """
    from pyecharts.charts import Line
    from pyecharts import options as opts

    line = (
        Line()
        .add_xaxis(x_data)
        .add_yaxis(title, y_data)
        .set_global_opts(title_opts=opts.TitleOpts(title=title))
    )
    if out_path:
        line.render(out_path)
    return line
