# セーブデータのテスト（PC の gcc で実行）
CFLAGS := -Wall -Wextra -O1 -I../tools/preview/fake -DSAVE_PARENT='"tmp"'

test: test_save
	./test_save

test_save: test_save.c ../source/save.c ../source/save.h ../source/data.h
	$(CC) $(CFLAGS) -o $@ test_save.c ../source/save.c

clean:
	rm -rf test_save tmp

.PHONY: test clean
