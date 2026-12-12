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
-> END
