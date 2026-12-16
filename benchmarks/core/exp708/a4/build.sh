#!/bin/bash
# build.sh <srcdir> <outdir> [extra cflags]
source ~/emsdk/emsdk_env.sh >/dev/null 2>&1
src=$1; out=$2; shift 2; mkdir -p $out; cd $src
EXP='_swmm_open,_swmm_start,_swmm_stride,_swmm_step,_swmm_end,_swmm_report,_swmm_close,_swmm_run,_swmm_getError,_swmm_getCount,_swmm_getIndex,_swmm_getName,_swmm_getValue,_swmm_setValue,_swmm_getMassBalErr,_swmm_getVersion,_swmm_getWarnings,_malloc,_free'
emcc $(ls *.c) -I include -O2 -DNDEBUG -w "$@" -sMODULARIZE=1 -sEXPORT_ES6=1 -sEXPORT_NAME=createSWMM -sENVIRONMENT=web,worker,node -sALLOW_MEMORY_GROWTH=1 -sSTACK_SIZE=1048576 -sEXPORTED_FUNCTIONS=$EXP -sEXPORTED_RUNTIME_METHODS=FS,cwrap,getValue,setValue,UTF8ToString -o $out/swmm.mjs
