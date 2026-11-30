-- LÖVE / LÖVE Potion の設定
function love.conf(t)
  -- セーブデータの保存先フォルダ名
  t.identity = "ryourimaster"
  t.appendidentity = false
  t.console = false
  -- PC プレビュー用（3DS では使われない）
  t.window.title = "りょうりマスター（PCプレビュー）"
  t.window.width = 400
  t.window.height = 480
  t.window.resizable = false
  t.modules.physics = false
  t.modules.video = false
end
