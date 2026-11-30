# PC 用プレビュー（WSL の Ubuntu などの gcc で実行）
SRC := ../../source
CFLAGS := -O1 -Ifake -I$(SRC) -DSAVE_PARENT='"out/tmp"' -Wno-unused-function

preview: preview.c $(SRC)/main.c $(SRC)/draw.c $(SRC)/icons.c $(SRC)/data.c $(SRC)/save.c
	mkdir -p out/tmp
	$(CC) $(CFLAGS) -o $@ preview.c $(SRC)/draw.c $(SRC)/icons.c $(SRC)/data.c $(SRC)/save.c -lm

clean:
	rm -rf preview out

.PHONY: clean
