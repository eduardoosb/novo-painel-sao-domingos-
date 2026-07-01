@echo off
setlocal
set ROOT=%~dp0
set BASES=%ROOT%bases

python "%ROOT%scripts\atualizar_dados.py" ^
  --production "%BASES%\Modulo_Producao_Fazenda_Sao_Domingos_v12_sem bugs.xlsm" ^
  --services "%BASES%\Modulo_Servicos_Fazenda_Sao_Domingos_reestruturado_v7_corrigido.xlsm" ^
  --observations "%BASES%\Modulo_Observacoes_Roca_Fazenda_Sao_Domingos_v2_corrigido.xlsm" ^
  --output "%ROOT%data\fazenda_data.js"

if errorlevel 1 (
  echo.
  echo Nao foi possivel atualizar os dados. Confira os nomes dos arquivos na pasta bases e a instalacao do Python.
  pause
  exit /b 1
)

echo.
echo Dados atualizados com sucesso.
pause
