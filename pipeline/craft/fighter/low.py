# below normal priority: every thread that nobody else wants, and no more. Two keep the normal one: who holds a place on the card (turn.mjs says so), as starved there it only blocks the place until its time is up, and a short job of one thread (NORMAL=1)
import ctypes,os
if not(os.environ.get('TURN_SLOT') or os.environ.get('NORMAL')):k=ctypes.WinDLL('kernel32');k.GetCurrentProcess.restype=ctypes.c_void_p;k.SetPriorityClass(ctypes.c_void_p(k.GetCurrentProcess()),0x4000)
