set -e
export MAGICK_THREAD_LIMIT=2
blender -b -t 8 --python-exit-code 1 -P studio.py -- 0 5 front visor interior back head tail door driver roof hub detail inlet >work/prod.log 2>&1 || { tail -15 work/prod.log; exit 1; }
bash work/finish.sh front visor interior back head tail door driver roof hub detail inlet
bash sprites.sh
bash denoise-tiles.sh
