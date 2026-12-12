VAR photo = false
VAR footprint = false
VAR answered = false
VAR took = false
VAR heard = false
VAR stable = false
VAR formal = true
=== message ===
{formal:
这里是七号舱。能源工程师一名，生还。请求更新撤离名单。
- else:
林岚，我还在。你欠我的那杯咖啡，先记在账上。
}
{heard:
附上西南站录音。名单上那个零，麻烦改成一。
- else:
如果有人收到，请转告南坡小队，我在等他们回家。
}
{stable:
四组电池都接上了。我会让门廊的灯一直亮着。
- else:
只剩三组。为省电，我每小时点一次灯。
}
{answered:
林岚，峡谷的灯亮了。隔着两公里的石头，我听见了。
}
{took:
石拱峡的信标由我拆除。请从搜救图上撤下 D4，别让人走那条暗路。
}
{photo && footprint:
已比对黄旗下的背包和谷底左靴的鞋印。林岚最后一次离开车队，是为了给我标出回来的路。
}
{photo && !footprint:
附上黄旗下队员的影像。请核对林岚登船时间，她在撤离后还留在谷口。
}
-> END
